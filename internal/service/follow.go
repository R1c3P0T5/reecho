package service

import (
	"context"
	"errors"
	"fmt"
	"iter"
	"sync"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	maxEventsBehind   = 500
	heartbeatInterval = 25 * time.Second
	// A browser holds a few streams, and a user has several browsers and devices.
	maxStreamsOfUser = 32
)

var ErrTooManyStreams = fmt.Errorf("an account can follow at most %d event streams at once", maxStreamsOfUser)

type streamLimiter struct {
	mutex  sync.Mutex
	byUser map[string]int
}

func (l *streamLimiter) acquire(userID string) error {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	if l.byUser[userID] == maxStreamsOfUser {
		return ErrTooManyStreams
	}
	if l.byUser == nil {
		l.byUser = map[string]int{}
	}
	l.byUser[userID]++
	return nil
}

func (l *streamLimiter) release(userID string) {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	if l.byUser[userID]--; l.byUser[userID] == 0 {
		delete(l.byUser, userID)
	}
}

// FollowTeam yields the events after since or, for nil, after the last one, and an empty batch every heartbeatInterval.
func (s *Service) FollowTeam(
	ctx context.Context, actor Actor, teamID string, since *int64,
) iter.Seq2[model.EventBatch, error] {
	return func(yield func(model.EventBatch, error) bool) {
		if err := s.streams.acquire(actor.user.ID); err != nil {
			yield(model.EventBatch{}, err)
			return
		}
		defer s.streams.release(actor.user.ID)
		// Watching starts before the first read, so that no commit falls between them.
		added, stop := s.store.WatchEvents(teamID)
		defer stop()
		for {
			batch, err := s.eventsSince(ctx, actor, teamID, since)
			if ctx.Err() != nil {
				return
			}
			if !yield(batch, err) || err != nil {
				return
			}
			since = &batch.Cursor
			select {
			case <-added:
			case <-time.After(heartbeatInterval):
			case <-ctx.Done():
				return
			}
		}
	}
}

func (s *Service) eventsSince(
	ctx context.Context, actor Actor, teamID string, since *int64,
) (batch model.EventBatch, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeFollower(tx, actor, teamID); err != nil {
			return err
		}
		if batch.Cursor, err = tx.LastSeq(teamID); err != nil || since == nil {
			return err
		}
		// A restored backup can put the reader ahead of the log.
		if behind := batch.Cursor - *since; behind < 0 || behind > maxEventsBehind {
			batch.Reset = true
			return nil
		}
		batch.Events, err = tx.EventsAfter(teamID, *since, maxEventsBehind)
		return err
	})
	return batch, err
}

// authorizeFollower reads the session again, because it can end while the actor follows.
func authorizeFollower(tx *store.Tx, actor Actor, teamID string) error {
	user, err := tx.UserBySession(actor.tokenHash, tx.Now())
	if errors.Is(err, store.ErrNotFound) {
		return ErrUnauthenticated
	}
	if err != nil {
		return err
	}
	actor.user = user
	return authorizeInTeam(tx, actor, viewTeam, teamID)
}
