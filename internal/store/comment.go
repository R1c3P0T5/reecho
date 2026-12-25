package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var selectComments = `SELECT m.id, m.finding, m.text, m.mentioned, u.id, u.name, ` + clientOf("m") + `, m.at
	FROM comments m JOIN users u ON u.id = m.user_id `

func (t *Tx) CreateComment(challengeID string, c model.Comment) (id string, err error) {
	mentioned, err := json.Marshal(c.Mentioned)
	if err != nil {
		return "", err
	}
	id = newID()
	return id, t.exec(`INSERT INTO comments (id, challenge_id, number, finding, text, mentioned, user_id, agent_id, at)
		VALUES (?1, ?2, (SELECT coalesce(max(number), 0) + 1 FROM comments WHERE challenge_id = ?2), ?3, ?4, ?5, ?6, ?7, ?8)`,
		id, challengeID, c.Finding, c.Text, string(mentioned), c.Actor.User.ID, c.Actor.ClientID(), c.At.Unix())
}

// CountComments counts those on the challenge and on its findings.
func (t *Tx) CountComments(challengeID string) (count int, err error) {
	err = t.row("SELECT count(*) FROM comments WHERE challenge_id = ?", challengeID).Scan(&count)
	return count, err
}

// In place of the number of the one finding to read the comments on.
const everyComment int64 = 0

// comments returns those on the challenge and on its findings, oldest first.
func (t *Tx) comments(challengeID string, finding int64) ([]model.Comment, error) {
	return list(t, scanComment, selectComments+
		"WHERE m.challenge_id = ?1 AND (?2 = 0 OR m.finding = ?2) ORDER BY m.number", challengeID, finding)
}

func (t *Tx) Comment(commentID string) (comment model.Comment, err error) {
	err = scanComment(t.row(selectComments+"WHERE m.id = ?", commentID), &comment)
	return comment, err
}

func scanComment(row scanner, c *model.Comment) error {
	var mentioned []byte
	var at int64
	err := row.Scan(&c.ID, &c.Finding, &c.Text, &mentioned, &c.Actor.User.ID, &c.Actor.User.Name, clientColumn{&c.Actor}, &at)
	if err != nil {
		return err
	}
	c.At = time.Unix(at, 0).UTC()
	return json.Unmarshal(mentioned, &c.Mentioned)
}
