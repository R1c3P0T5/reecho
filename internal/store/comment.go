package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func (t *Tx) CreateComment(challengeID string, c model.Comment) (id string, err error) {
	id = newID()
	return id, t.exec(`INSERT INTO comments (id, challenge_id, number, finding, text, user_id, at)
		VALUES (?1, ?2, (SELECT coalesce(max(number), 0) + 1 FROM comments WHERE challenge_id = ?2), ?3, ?4, ?5, ?6)`,
		id, challengeID, c.Finding, c.Text, c.Actor.User.ID, c.At.Unix())
}

// CountComments counts those on the challenge and on its findings.
func (t *Tx) CountComments(challengeID string) (count int, err error) {
	err = t.row("SELECT count(*) FROM comments WHERE challenge_id = ?", challengeID).Scan(&count)
	return count, err
}

// comments returns those on the challenge and on its findings, oldest first.
func (t *Tx) comments(challengeID string) ([]model.Comment, error) {
	return list(t, func(row scanner, c *model.Comment) error {
		var at int64
		err := row.Scan(&c.ID, &c.Finding, &c.Text, &c.Actor.User.ID, &c.Actor.User.Name, &at)
		c.At = time.Unix(at, 0).UTC()
		return err
	}, `SELECT m.id, m.finding, m.text, u.id, u.name, m.at
		FROM comments m JOIN users u ON u.id = m.user_id
		WHERE m.challenge_id = ? ORDER BY m.number`, challengeID)
}
