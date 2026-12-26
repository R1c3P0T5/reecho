package store

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const selectAnnouncements = `SELECT n.id, n.competition_id, n.title, n.text,
	(SELECT json_group_array(challenge_id ORDER BY challenge_id) FROM announcement_challenges WHERE announcement_id = n.id),
	coalesce(u.id, ''), coalesce(u.name, ''), coalesce(n.system, ''), n.published_at, n.version,
	n.is_managed, n.external_id, n.external_at, coalesce(n.platform_url, ''), n.withdrawn_at, n.is_truncated, n.links_corrected
	FROM announcements n LEFT JOIN users u ON u.id = n.user_id `

const newestAnnouncementFirst = "ORDER BY n.published_at DESC, n.rowid DESC"

func (t *Tx) CreateAnnouncement(a model.Announcement) (id string, err error) {
	id = newID()
	err = t.exec(`INSERT INTO announcements (id, competition_id, title, text, user_id, system, published_at, version,
			is_managed, external_id, external_at, platform_url, is_truncated)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, a.CompetitionID, a.Title, a.Text, textOrNull(a.Actor.User.ID), textOrNull(string(a.Actor.System)),
		a.PublishedAt.Unix(), a.Version, a.ManagedBy == model.ManagedByPlatform, a.ExternalID, unixOrNull(a.ExternalAt),
		textOrNull(a.PlatformURL), a.Truncated)
	if err != nil {
		return "", err
	}
	return id, t.linkAnnouncement(id, a.ChallengeIDs)
}

// UpdateAnnouncement saves everything but who added the announcement, and when.
func (t *Tx) UpdateAnnouncement(a model.Announcement) error {
	err := t.exec(`UPDATE announcements SET title = ?, text = ?, version = ?, is_managed = ?, external_id = ?, external_at = ?,
			platform_url = ?, withdrawn_at = ?, is_truncated = ?, links_corrected = ?
		WHERE id = ?`,
		a.Title, a.Text, a.Version, a.ManagedBy == model.ManagedByPlatform, a.ExternalID, unixOrNull(a.ExternalAt),
		textOrNull(a.PlatformURL), unixOrNull(a.WithdrawnAt), a.Truncated, a.LinksCorrected, a.ID)
	if err != nil {
		return err
	}
	if err := t.exec("DELETE FROM announcement_challenges WHERE announcement_id = ?", a.ID); err != nil {
		return err
	}
	return t.linkAnnouncement(a.ID, a.ChallengeIDs)
}

func (t *Tx) linkAnnouncement(id string, challengeIDs []string) error {
	encoded, err := json.Marshal(append([]string{}, challengeIDs...))
	if err != nil {
		return err
	}
	return t.exec(`INSERT INTO announcement_challenges (announcement_id, challenge_id)
		SELECT ?, value FROM json_each(?)`, id, string(encoded))
}

// MoveAnnouncementLinks links the announcements about one challenge to another one too.
// The links of the first one go when it is deleted.
func (t *Tx) MoveAnnouncementLinks(from, to string) error {
	return t.exec(`INSERT OR IGNORE INTO announcement_challenges (announcement_id, challenge_id)
		SELECT announcement_id, ? FROM announcement_challenges WHERE challenge_id = ?`, to, from)
}

func (t *Tx) DeleteAnnouncement(id string) error {
	return t.exec("DELETE FROM announcements WHERE id = ?", id)
}

// ReleaseAnnouncements hands those that the platform managed to the team.
func (t *Tx) ReleaseAnnouncements(competitionID string) error {
	return t.exec("UPDATE announcements SET is_managed = 0 WHERE competition_id = ?", competitionID)
}

// ReclaimAnnouncements gives a platform those back that it managed before, whichever scheme its address had then.
func (t *Tx) ReclaimAnnouncements(competitionID, platformURL string) error {
	return t.exec(`UPDATE announcements SET is_managed = 1
		WHERE competition_id = ?1 AND substr(platform_url, instr(platform_url, '://')) = substr(?2, instr(?2, '://'))`,
		competitionID, platformURL)
}

// CountAnnouncements counts those of the members apart from those of platforms.
func (t *Tx) CountAnnouncements(competitionID string) (ofMembers, ofPlatforms int, err error) {
	err = t.row(`SELECT count(*) FILTER (WHERE external_id IS NULL), count(external_id)
		FROM announcements WHERE competition_id = ?`, competitionID).Scan(&ofMembers, &ofPlatforms)
	return ofMembers, ofPlatforms, err
}

func (t *Tx) Announcement(id string) (announcement model.Announcement, err error) {
	err = scanAnnouncement(t.row(selectAnnouncements+"WHERE n.id = ?", id), &announcement)
	return announcement, err
}

// Announcements returns those of the competition, newest first.
func (t *Tx) Announcements(competitionID string) ([]model.Announcement, error) {
	return list(t, scanAnnouncement, selectAnnouncements+"WHERE n.competition_id = ? "+newestAnnouncementFirst, competitionID)
}

// announcementsAbout returns those about the challenge, newest first.
func (t *Tx) announcementsAbout(challengeID string) ([]model.Announcement, error) {
	return list(t, scanAnnouncement, selectAnnouncements+
		"WHERE n.id IN (SELECT announcement_id FROM announcement_challenges WHERE challenge_id = ?) "+newestAnnouncementFirst,
		challengeID)
}

func scanAnnouncement(row scanner, a *model.Announcement) error {
	var challengeIDs []byte
	var publishedAt int64
	var isManaged bool
	var externalAt, withdrawnAt sql.NullInt64
	err := row.Scan(&a.ID, &a.CompetitionID, &a.Title, &a.Text, &challengeIDs,
		&a.Actor.User.ID, &a.Actor.User.Name, &a.Actor.System, &publishedAt, &a.Version,
		&isManaged, &a.ExternalID, &externalAt, &a.PlatformURL, &withdrawnAt, &a.Truncated, &a.LinksCorrected)
	if err != nil {
		return err
	}
	a.PublishedAt = time.Unix(publishedAt, 0).UTC()
	a.ExternalAt, a.WithdrawnAt = timeOrNil(externalAt), timeOrNil(withdrawnAt)
	a.ManagedBy = model.ManagedByTeam
	if isManaged {
		a.ManagedBy = model.ManagedByPlatform
	}
	return json.Unmarshal(challengeIDs, &a.ChallengeIDs)
}
