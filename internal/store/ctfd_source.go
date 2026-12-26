package store

import (
	"database/sql"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// ReplaceCTFdSource forgets the state of the connection that the competition had, except the unannounced challenges
// and announcements.
// The source brings the time when its announcements were read.
func (t *Tx) ReplaceCTFdSource(source model.PlatformConnection, sealedCredential []byte) error {
	var challenges, announcements int
	err := t.row(`SELECT coalesce(max(unannounced_challenges), 0), coalesce(max(unannounced_announcements), 0)
		FROM platform_connections WHERE competition_id = ?`, source.CompetitionID).Scan(&challenges, &announcements)
	if err != nil {
		return err
	}
	if err := t.DeleteCTFdSource(source.CompetitionID); err != nil {
		return err
	}
	return t.exec(`INSERT INTO platform_connections
		(competition_id, kind, url, credential_kind, sealed_credential, account, interval_minutes, next_sync_at,
			unannounced_challenges, unannounced_announcements, announcements_read_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, source.CompetitionID, source.Kind, source.URL, source.CredentialKind, sealedCredential,
		source.Account, source.IntervalMinutes, unixOrNull(source.NextSyncAt), challenges,
		announcements, unixOrNull(source.AnnouncementsReadAt))
}

func (t *Tx) DeleteCTFdSource(competitionID string) error {
	return t.exec("DELETE FROM platform_connections WHERE competition_id = ?", competitionID)
}

func (t *Tx) CTFdSource(competitionID string) (source model.PlatformConnection, err error) {
	var lastSuccessAt, lastFailureAt, nextSyncAt, filesMissingSince, announcementsReadAt sql.NullInt64
	var lastFailure sql.NullString
	err = t.row(`SELECT s.competition_id, s.kind, s.url, s.credential_kind, s.account,
			(SELECT count(*) FROM challenges WHERE competition_id = s.competition_id AND external_id IS NOT NULL AND NOT locked),
			s.last_success_at, s.last_failure_at, s.last_failure, s.interval_minutes, s.next_sync_at, s.failures,
			s.files_missing_since, s.announcements_failure, s.announcements_read_at
		FROM platform_connections s WHERE s.competition_id = ?
			AND s.competition_id IN `+liveCompetitions, competitionID).
		Scan(&source.CompetitionID, &source.Kind, &source.URL, &source.CredentialKind, &source.Account, &source.OpenedChallenges,
			&lastSuccessAt, &lastFailureAt, &lastFailure, &source.IntervalMinutes, &nextSyncAt, &source.Failures,
			&filesMissingSince, &source.AnnouncementsFailure, &announcementsReadAt)
	source.LastSuccessAt, source.NextSyncAt = timeOrNil(lastSuccessAt), timeOrNil(nextSyncAt)
	source.FilesMissingSince, source.AnnouncementsReadAt = timeOrNil(filesMissingSince), timeOrNil(announcementsReadAt)
	if lastFailure.Valid {
		source.LastFailure = &model.PlatformFailure{
			At: time.Unix(lastFailureAt.Int64, 0).UTC(), Reason: model.CTFdFailureReason(lastFailure.String),
		}
	}
	return source, err
}

func (t *Tx) SealedCTFdCredential(competitionID string) (sealed []byte, err error) {
	err = t.row(`SELECT sealed_credential FROM platform_connections WHERE competition_id = ?
		AND competition_id IN `+liveCompetitions, competitionID).Scan(&sealed)
	return sealed, err
}

// AddUnannouncedChallenges returns how many the competition has with these.
func (t *Tx) AddUnannouncedChallenges(competitionID string, count int) (total int, err error) {
	err = t.row(`UPDATE platform_connections SET unannounced_challenges = unannounced_challenges + ?
		WHERE competition_id = ? RETURNING unannounced_challenges`, count, competitionID).Scan(&total)
	return total, err
}

func (t *Tx) ClearUnannouncedChallenges(competitionID string) error {
	return t.exec("UPDATE platform_connections SET unannounced_challenges = 0 WHERE competition_id = ?", competitionID)
}

func (t *Tx) RecordCTFdSuccess(competitionID string, at time.Time, next, filesMissingSince *time.Time) error {
	return t.exec(`UPDATE platform_connections
		SET last_success_at = ?, last_failure_at = NULL, last_failure = NULL, failures = 0, next_sync_at = ?,
			files_missing_since = ?
		WHERE competition_id = ?`, at.Unix(), unixOrNull(next), unixOrNull(filesMissingSince), competitionID)
}

func (t *Tx) RecordCTFdFailure(competitionID string, failure model.PlatformFailure, next *time.Time) error {
	return t.exec(`UPDATE platform_connections
		SET last_failure_at = ?, last_failure = ?, failures = failures + 1, next_sync_at = ?
		WHERE competition_id = ?`, failure.At.Unix(), failure.Reason, unixOrNull(next), competitionID)
}

// AddUnannouncedAnnouncements returns how many the competition has with these.
func (t *Tx) AddUnannouncedAnnouncements(competitionID string, count int) (total int, err error) {
	err = t.row(`UPDATE platform_connections SET unannounced_announcements = unannounced_announcements + ?
		WHERE competition_id = ? RETURNING unannounced_announcements`, count, competitionID).Scan(&total)
	return total, err
}

func (t *Tx) ClearUnannouncedAnnouncements(competitionID string) error {
	return t.exec("UPDATE platform_connections SET unannounced_announcements = 0 WHERE competition_id = ?", competitionID)
}

// RecordAnnouncementsRead takes a failure that left out only new announcements, or nil.
func (t *Tx) RecordAnnouncementsRead(
	competitionID string, at time.Time, failure *model.AnnouncementsFailureReason,
) error {
	return t.exec(`UPDATE platform_connections SET announcements_read_at = ?, announcements_failure = ?
		WHERE competition_id = ?`, at.Unix(), failure, competitionID)
}

func (t *Tx) RecordAnnouncementsFailure(competitionID string, reason model.AnnouncementsFailureReason) error {
	return t.exec("UPDATE platform_connections SET announcements_failure = ? WHERE competition_id = ?", reason, competitionID)
}

// DueCTFdSources returns the competitions to sync: those that have started, and after their end
// those without a success since, for an hour. Missing files keep a competition due for an hour, or until an hour after
// its end.
func (t *Tx) DueCTFdSources(now time.Time) ([]string, error) {
	return list(t, func(row scanner, competitionID *string) error { return row.Scan(competitionID) },
		`SELECT s.competition_id FROM platform_connections s JOIN competitions c ON c.id = s.competition_id
		WHERE s.next_sync_at <= ?1 AND c.id IN `+liveCompetitions+` AND (
			(c.starts_at IS NULL OR c.starts_at <= ?1)
				AND (c.ends_at IS NULL OR ?1 < c.ends_at
					OR ?1 < c.ends_at + 3600 AND (coalesce(s.last_success_at, 0) < c.ends_at OR s.files_missing_since IS NOT NULL))
			OR ?1 < s.files_missing_since + 3600)
		ORDER BY s.next_sync_at`, now.Unix())
}

func (t *Tx) CountCTFdSources() (count int, err error) {
	err = t.row("SELECT count(*) FROM platform_connections").Scan(&count)
	return count, err
}
