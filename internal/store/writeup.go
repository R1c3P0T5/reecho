package store

import (
	"errors"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var selectWriteups = `SELECT w.version, w.text, u.id, u.name, ` + clientOf("w") + `, w.at
	FROM writeup_versions w JOIN users u ON u.id = w.user_id `

// AddWriteupVersion keeps the earlier versions.
func (t *Tx) AddWriteupVersion(challengeID string, version int64, text string, author model.Actor, at time.Time) error {
	return t.exec("INSERT INTO writeup_versions (challenge_id, version, text, user_id, agent_id, at) VALUES (?, ?, ?, ?, ?, ?)",
		challengeID, version, text, author.User.ID, author.ClientID(), at.Unix())
}

// Writeup returns the version of the writeup with the number, or the current one for 0.
func (t *Tx) Writeup(challengeID string, version int64) (writeup model.Writeup, err error) {
	var author model.Actor
	var at int64
	err = t.row(selectWriteups+"WHERE w.challenge_id = ?1 AND (?2 = 0 OR w.version = ?2) ORDER BY w.version DESC LIMIT 1",
		challengeID, version).
		Scan(&writeup.Version, &writeup.Text, &author.User.ID, &author.User.Name, clientColumn{&author}, &at)
	if err != nil {
		return model.Writeup{}, err
	}
	writeup.Actor, writeup.At = &author, new(time.Unix(at, 0).UTC())
	return writeup, nil
}

// WriteupVersionsBefore returns the versions below the number, newest first, without their texts.
func (t *Tx) WriteupVersionsBefore(challengeID string, number int64, limit int) ([]model.WriteupVersion, error) {
	return list(t, func(row scanner, v *model.WriteupVersion) error {
		var at int64
		err := row.Scan(&v.Version, &v.Actor.User.ID, &v.Actor.User.Name, clientColumn{&v.Actor}, &at)
		v.At = time.Unix(at, 0).UTC()
		return err
	}, `SELECT w.version, u.id, u.name, `+clientOf("w")+`, w.at FROM writeup_versions w JOIN users u ON u.id = w.user_id
		WHERE w.challenge_id = ? AND w.version < ? ORDER BY w.version DESC LIMIT ?`, challengeID, number, limit)
}

// writeupVersion is nil for a challenge without a writeup.
func (t *Tx) writeupVersion(challengeID string) (*model.WriteupVersion, error) {
	writeup, err := t.Writeup(challengeID, 0)
	if errors.Is(err, ErrNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &model.WriteupVersion{Version: writeup.Version, Actor: *writeup.Actor, At: *writeup.At}, nil
}
