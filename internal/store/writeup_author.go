package store

import (
	"encoding/json"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// NamedWriteupAuthors returns, by challenge, the members who were named for the writeups.
func (t *Tx) NamedWriteupAuthors(challengeIDs []string) (map[string]model.UserIdentity, error) {
	encoded, err := json.Marshal(challengeIDs)
	if err != nil {
		return nil, err
	}
	authors := map[string]model.UserIdentity{}
	_, err = list(t, func(row scanner, _ *struct{}) error {
		var challengeID string
		var author model.UserIdentity
		err := row.Scan(&challengeID, &author.ID, &author.Name)
		authors[challengeID] = author
		return err
	}, `SELECT w.challenge_id, u.id, u.name FROM writeup_authors w JOIN users u ON u.id = w.user_id
		WHERE w.challenge_id IN (SELECT value FROM json_each(?))`, string(encoded))
	return authors, err
}

// NamedWriteupAuthor returns ErrNotFound while the default author writes the writeup.
func (t *Tx) NamedWriteupAuthor(challengeID string) (author model.UserIdentity, err error) {
	err = t.row(`SELECT u.id, u.name FROM writeup_authors w JOIN users u ON u.id = w.user_id
		WHERE w.challenge_id = ?`, challengeID).Scan(&author.ID, &author.Name)
	return author, err
}

func (t *Tx) NameWriteupAuthor(challengeID, teamID, userID string) error {
	return t.exec(`INSERT INTO writeup_authors (challenge_id, team_id, user_id) VALUES (?, ?, ?)
		ON CONFLICT (challenge_id) DO UPDATE SET user_id = excluded.user_id`, challengeID, teamID, userID)
}

// ResetWriteupAuthor returns ErrNotFound when nobody was named.
func (t *Tx) ResetWriteupAuthor(challengeID string) error {
	return t.execOne("DELETE FROM writeup_authors WHERE challenge_id = ?", challengeID)
}
