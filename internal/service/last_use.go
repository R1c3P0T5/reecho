package service

import (
	"sync"
	"time"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// Keeps most requests from waiting for the write lock.
const useRecordInterval = time.Minute

func needsUseRecord(lastUsed *time.Time, now time.Time) bool {
	return lastUsed == nil || now.Sub(*lastUsed) >= useRecordInterval
}

// useRecorder tracks the writes of the last use of sessions, which no request waits for.
type useRecorder struct {
	mu sync.Mutex
	// attempted holds the sessions that were tried within useRecordInterval, failures included, by token hash.
	attempted map[string]time.Time
	writes    sync.WaitGroup
}

// claim reports whether the session has had no attempt within useRecordInterval, and notes this one.
func (r *useRecorder) claim(tokenHash []byte, now time.Time) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	for key, at := range r.attempted {
		if now.Sub(at) >= useRecordInterval {
			delete(r.attempted, key)
		}
	}
	if _, found := r.attempted[string(tokenHash)]; found {
		return false
	}
	if r.attempted == nil {
		r.attempted = map[string]time.Time{}
	}
	r.attempted[string(tokenHash)] = now
	return true
}

// recordSessionUse returns before the write, which can wait long for the write lock.
func (s *Service) recordSessionUse(actor Actor, now time.Time) {
	if !s.sessionUses.claim(actor.tokenHash, now) {
		return
	}
	s.sessionUses.writes.Go(func() {
		err := s.store.Write(s.running, func(tx *store.Tx) error {
			return tx.SetSessionUsed(actor.tokenHash, useRecordInterval)
		})
		// A stopping server gives up the write.
		if err != nil && s.running.Err() == nil {
			log.Warn("session", "record use of a session of user %s failed, %v", actor.user.ID, err)
		}
	})
}
