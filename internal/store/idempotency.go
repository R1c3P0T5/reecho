package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func (t *Tx) IdempotentObject(author model.Actor, key string) (objectID string, contentHash []byte, err error) {
	err = t.row("SELECT object_id, content_hash FROM idempotency_keys WHERE user_id = ? AND coalesce(agent_id, '') = coalesce(?, '') AND key = ?",
		author.User.ID, author.ClientID(), key).Scan(&objectID, &contentHash)
	return objectID, contentHash, err
}

func (t *Tx) AddIdempotencyKey(author model.Actor, key string, contentHash []byte, objectID string, at time.Time) error {
	return t.exec("INSERT INTO idempotency_keys (user_id, agent_id, key, content_hash, object_id, at) VALUES (?, ?, ?, ?, ?, ?)",
		author.User.ID, author.ClientID(), key, contentHash, objectID, at.Unix())
}

func (t *Tx) DeleteIdempotencyKeys(before time.Time) error {
	return t.exec("DELETE FROM idempotency_keys WHERE at <= ?", before.Unix())
}
