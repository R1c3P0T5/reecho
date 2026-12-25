package service

import (
	"context"
	"errors"

	"github.com/R1c3P0T5/reecho/internal/store"
)

var errCompetitionDeleted = errors.New("the competition was deleted")

// checkCompetitionLasts fails when the competition or its team is deleted.
func (s *Service) checkCompetitionLasts(ctx context.Context, competitionID string) error {
	return s.store.Read(ctx, func(tx *store.Tx) error {
		has, err := tx.HasCompetition(competitionID)
		if err == nil && !has {
			return errCompetitionDeleted
		}
		return err
	})
}

// whileCompetitionLasts returns a context that ends with errCompetitionDeleted as its cause on a deletion.
func (s *Service) whileCompetitionLasts(
	ctx context.Context, teamID, competitionID string,
) (lasting context.Context, stop func()) {
	lasting, cancel := context.WithCancelCause(ctx)
	// A deletion is an event of the team, so watching starts before the first check.
	added, unwatch := s.store.WatchEvents(teamID)
	go func() {
		defer unwatch()
		for {
			if err := s.checkCompetitionLasts(lasting, competitionID); errors.Is(err, errCompetitionDeleted) {
				cancel(errCompetitionDeleted)
				return
			}
			select {
			case <-added:
			case <-lasting.Done():
				return
			}
		}
	}()
	return lasting, func() { cancel(nil) }
}
