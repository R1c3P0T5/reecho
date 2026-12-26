package service

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	dueSourcesCheckInterval = 15 * time.Second
	concurrentSyncs         = 4
	maxSyncDelay            = time.Hour
	// A CTFd may ask for a longer wait than the backoff, such as until the next day.
	maxRetryAfter = 24 * time.Hour
)

// SyncCTFdSources syncs the connections that are due until ctx ends, and returns when no sync runs.
func (s *Service) SyncCTFdSources(ctx context.Context) {
	var syncs sync.WaitGroup
	defer syncs.Wait()
	slots := make(chan struct{}, concurrentSyncs)
	ticker := time.NewTicker(dueSourcesCheckInterval)
	defer ticker.Stop()
	for {
		s.startDueSyncs(ctx, s.store.Now(), &syncs, slots)
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// startDueSyncs does not wait for a sync, so that a slow CTFd delays no other connection.
// A connection that finds every slot taken stays due for the next check.
func (s *Service) startDueSyncs(ctx context.Context, now time.Time, syncs *sync.WaitGroup, slots chan struct{}) {
	var due []string
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		due, err = tx.DueCTFdSources(now)
		return err
	})
	if err != nil {
		if ctx.Err() == nil {
			log.Error("sync", "list due CTFd connections failed, %v", err)
		}
		return
	}
	s.lastSyncCheck.Store(&now)

	for _, competitionID := range due {
		if _, running := s.syncing.Load(competitionID); running {
			continue
		}
		select {
		case slots <- struct{}{}:
		default:
			return
		}
		syncs.Go(func() {
			defer func() { <-slots }()
			s.syncDueSource(ctx, competitionID, now)
		})
	}
}

// syncDueSource keeps a panic in one sync from ending the server.
func (s *Service) syncDueSource(ctx context.Context, competitionID string, now time.Time) {
	defer func() {
		if cause := recover(); cause != nil {
			log.Error("sync", "sync of competition %s panicked, %v", competitionID, cause)
			s.postponeSync(ctx, competitionID, now)
		}
	}()
	if _, running := s.syncing.LoadOrStore(competitionID, true); running {
		return
	}
	defer s.syncing.Delete(competitionID)

	result, err := s.syncCTFd(ctx, competitionID, now, scheduledDownloads)
	switch {
	case ctx.Err() != nil || errors.Is(err, ErrCTFdSourceNotFound) || errors.Is(err, ErrCTFdSourceChanged):
	case err != nil:
		log.Error("sync", "sync of competition %s failed, %v", competitionID, err)
		s.postponeSync(ctx, competitionID, now)
	case result != nil && *result != (model.PlatformSyncResult{}):
		log.OK("sync", "synced competition %s: %d added, %d linked, %d updated, %d missing, %d skipped; "+
			"announcements: %d added, %d updated, %d withdrawn",
			competitionID, result.Added, result.Linked, result.Updated, result.Missing, result.Skipped,
			result.Announcements.Added, result.Announcements.Updated, result.Announcements.Withdrawn)
	}
}

// postponeSync records a failure of the server itself. Without it the connection stays due,
// and every check reads all of CTFd again.
func (s *Service) postponeSync(ctx context.Context, competitionID string, now time.Time) {
	err := s.write(context.WithoutCancel(ctx), func(tx *store.Tx) error {
		source, err := tx.CTFdSource(competitionID)
		if err != nil {
			return err
		}
		failure := failedRead{reason: model.CTFdInternalError}
		return tx.RecordCTFdFailure(competitionID, model.PlatformFailure{At: now, Reason: failure.reason},
			retryTime(source, failure, now))
	})
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		log.Error("sync", "postpone sync of competition %s failed, %v", competitionID, err)
	}
}

func syncInterval(source model.PlatformConnection) time.Duration {
	return time.Duration(source.IntervalMinutes) * time.Minute
}

// retryTime is nil when no later sync can succeed without a change by the team.
func retryTime(source model.PlatformConnection, failure failedRead, now time.Time) *time.Time {
	switch failure.reason {
	case model.CTFdFailureReason(ctfd.CredentialRejected):
		return nil
	case model.CTFdFailureReason(ctfd.Forbidden):
		// CTFd answers so before the competition opens and after it ends.
		return new(now.Add(syncInterval(source)))
	}
	// source.Failures counts the failures before this one.
	return new(now.Add(max(backoff(syncInterval(source), source.Failures), min(failure.retryAfter, maxRetryAfter))))
}

// backoff is the wait after a failure that comes after others.
func backoff(interval time.Duration, failuresBefore int) time.Duration {
	return min(interval<<min(failuresBefore+1, 6), maxSyncDelay)
}
