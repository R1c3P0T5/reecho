package service

import (
	"context"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// ClaimHistory returns the claims that ran after from, and every claim when from is zero.
func (s *Service) ClaimHistory(
	ctx context.Context, actor Actor, competitionID string, from time.Time,
) (history model.ClaimHistory, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, viewTeam, competitionID)
		if err != nil {
			return err
		}
		if history.Cursor, err = tx.LastSeq(competition.TeamID); err != nil {
			return err
		}
		if history.Claims, err = tx.ClaimRecords(competitionID, from); err != nil {
			return err
		}
		history.Actors, err = tx.ClaimActors(competition.TeamID, competitionID, from)
		return err
	})
	return history, err
}
