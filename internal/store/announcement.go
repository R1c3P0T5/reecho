package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const selectAnnouncements = `SELECT n.id, n.competition_id, n.title, n.text,
	(SELECT json_group_array(challenge_id ORDER BY challenge_id) FROM announcement_challenges WHERE announcement_id = n.id),
	u.id, u.name, n.published_at, n.version
	FROM announcements n JOIN users u ON u.id = n.user_id `

const newestAnnouncementFirst = "ORDER BY n.published_at DESC, n.rowid DESC"

func (t *Tx) CreateAnnouncement(a model.Announcement) (id string, err error) {
	id = newID()
	err = t.exec(`INSERT INTO announcements (id, competition_id, title, text, user_id, published_at, version)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		id, a.CompetitionID, a.Title, a.Text, a.Actor.User.ID, a.PublishedAt.Unix(), a.Version)
	if err != nil {
		return "", err
	}
	return id, t.linkAnnouncement(id, a.ChallengeIDs)
}

// UpdateAnnouncement saves the title, the text, the challenges and the version.
func (t *Tx) UpdateAnnouncement(a model.Announcement) error {
	err := t.exec("UPDATE announcements SET title = ?, text = ?, version = ? WHERE id = ?", a.Title, a.Text, a.Version, a.ID)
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

func (t *Tx) CountAnnouncements(competitionID string) (count int, err error) {
	err = t.row("SELECT count(*) FROM announcements WHERE competition_id = ?", competitionID).Scan(&count)
	return count, err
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
	err := row.Scan(&a.ID, &a.CompetitionID, &a.Title, &a.Text, &challengeIDs,
		&a.Actor.User.ID, &a.Actor.User.Name, &publishedAt, &a.Version)
	if err != nil {
		return err
	}
	a.PublishedAt = time.Unix(publishedAt, 0).UTC()
	return json.Unmarshal(challengeIDs, &a.ChallengeIDs)
}
