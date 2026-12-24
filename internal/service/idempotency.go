package service

import (
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"time"

	"github.com/R1c3P0T5/reecho/internal/store"
)

const idempotencyKeyLifetime = 24 * time.Hour

var ErrIdempotencyKeyReused = errors.New("the idempotency key belongs to an earlier request with other content")

// WithIdempotencyKey makes the next creation happen once, however often it is retried. An empty key does nothing.
func (a Actor) WithIdempotencyKey(key string) Actor {
	a.idempotencyKey = key
	return a
}

// createOnce returns the object of the earlier request with the same key instead of creating another.
// The content names the operation and everything that the request asks for.
func createOnce(
	tx *store.Tx, actor Actor, content []any, create func() (objectID string, err error),
) (objectID string, err error) {
	if actor.idempotencyKey == "" {
		return create()
	}
	encoded, err := json.Marshal(content)
	if err != nil {
		return "", err
	}
	hash := sha256.Sum256(encoded)
	now, author := tx.Now(), actor.author()
	if err := tx.DeleteIdempotencyKeys(now.Add(-idempotencyKeyLifetime)); err != nil {
		return "", err
	}
	objectID, earlierHash, err := tx.IdempotentObject(author, actor.idempotencyKey)
	if err == nil {
		if !bytes.Equal(hash[:], earlierHash) {
			return "", ErrIdempotencyKeyReused
		}
		return objectID, nil
	}
	if !errors.Is(err, store.ErrNotFound) {
		return "", err
	}
	if objectID, err = create(); err != nil {
		return "", err
	}
	return objectID, tx.AddIdempotencyKey(author, actor.idempotencyKey, hash[:], objectID, now)
}
