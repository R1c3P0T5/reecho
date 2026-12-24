package store

import (
	"database/sql"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// ReplaceCTFdSource forgets the state of the connection that the competition had.
func (t *Tx) ReplaceCTFdSource(source model.CTFdSource, sealedCredential []byte) error {
	if err := t.DeleteCTFdSource(source.CompetitionID); err != nil {
		return err
	}
	return t.exec(`INSERT INTO ctfd_sources (competition_id, url, credential_kind, sealed_credential, account)
		VALUES (?, ?, ?, ?, ?)`, source.CompetitionID, source.URL, source.CredentialKind, sealedCredential, source.Account)
}

func (t *Tx) DeleteCTFdSource(competitionID string) error {
	return t.exec("DELETE FROM ctfd_sources WHERE competition_id = ?", competitionID)
}

func (t *Tx) CTFdSource(competitionID string) (source model.CTFdSource, err error) {
	var lastSuccessAt, lastFailureAt sql.NullInt64
	var lastFailure sql.NullString
	err = t.row(`SELECT s.competition_id, s.url, s.credential_kind, s.account,
			(SELECT count(*) FROM challenges WHERE competition_id = s.competition_id AND ctfd_id IS NOT NULL AND NOT ctfd_locked),
			s.last_success_at, s.last_failure_at, s.last_failure
		FROM ctfd_sources s WHERE s.competition_id = ?`, competitionID).
		Scan(&source.CompetitionID, &source.URL, &source.CredentialKind, &source.Account, &source.OpenedChallenges,
			&lastSuccessAt, &lastFailureAt, &lastFailure)
	source.LastSuccessAt = timeOrNil(lastSuccessAt)
	if lastFailure.Valid {
		source.LastFailure = &model.CTFdFailure{
			At: time.Unix(lastFailureAt.Int64, 0).UTC(), Reason: model.CTFdFailureReason(lastFailure.String),
		}
	}
	return source, err
}

func (t *Tx) SealedCTFdCredential(competitionID string) (sealed []byte, err error) {
	err = t.row("SELECT sealed_credential FROM ctfd_sources WHERE competition_id = ?", competitionID).Scan(&sealed)
	return sealed, err
}

func (t *Tx) RecordCTFdSuccess(competitionID string, at time.Time) error {
	return t.exec(`UPDATE ctfd_sources SET last_success_at = ?, last_failure_at = NULL, last_failure = NULL
		WHERE competition_id = ?`, at.Unix(), competitionID)
}

func (t *Tx) RecordCTFdFailure(competitionID string, failure model.CTFdFailure) error {
	return t.exec("UPDATE ctfd_sources SET last_failure_at = ?, last_failure = ? WHERE competition_id = ?",
		failure.At.Unix(), failure.Reason, competitionID)
}

func (t *Tx) CountCTFdSources() (count int, err error) {
	err = t.row("SELECT count(*) FROM ctfd_sources").Scan(&count)
	return count, err
}
