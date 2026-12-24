package service

import (
	"context"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// Changes groups the events after since by challenge.
func (s *Service) Changes(
	ctx context.Context, actor Actor, competitionID string, since int64,
) (changes model.Changes, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, viewTeam, competitionID)
		if err != nil {
			return err
		}
		if changes.Cursor, err = tx.LastSeq(competition.TeamID); err != nil {
			return err
		}
		changes.Since.Seq = since
		if changes.Since.At, err = tx.EventTime(competition.TeamID, since); err != nil {
			return err
		}
		changes.Challenges, err = tx.ChangedChallenges(competition.TeamID, competitionID, since)
		return err
	})
	return changes, err
}
