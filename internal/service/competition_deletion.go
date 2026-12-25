package service

import (
	"context"
	"errors"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// DeleteCompetition ends all access to the competition. PurgeDeleted removes it after deletionRetention.
func (s *Service) DeleteCompetition(ctx context.Context, actor Actor, competitionID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, deleteCompetition, competitionID)
		if err != nil {
			return err
		}
		err = recordCompetitionDeletion(
			tx, actor, competition.TeamID, competitionID, "deleted", competition.Handle, competition.Name)
		if err != nil {
			return err
		}
		return tx.DeleteCompetition(competitionID, actor.user.ID)
	})
}

// DeletedCompetitions returns those of the team that can be restored.
func (s *Service) DeletedCompetitions(
	ctx context.Context, actor Actor, teamID string,
) (competitions []model.DeletedCompetition, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, restoreCompetition, teamID); err != nil {
			return err
		}
		competitions, err = tx.DeletedCompetitions(teamID, tx.Now().Add(-deletionRetention))
		for i := range competitions {
			competitions[i].PurgedAt = competitions[i].DeletedAt.Add(deletionRetention)
		}
		return err
	})
	return competitions, err
}

// RestoreCompetition gives the competition another handle when its own is taken.
func (s *Service) RestoreCompetition(
	ctx context.Context, actor Actor, competitionID string,
) (restored model.Competition, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		teamID, err := tx.DeletedCompetitionTeam(competitionID, tx.Now().Add(-deletionRetention))
		if errors.Is(err, store.ErrNotFound) {
			return authorize(actor, restoreCompetition, noRole)
		}
		if err != nil {
			return err
		}
		if err := authorizeInTeam(tx, actor, restoreCompetition, teamID); err != nil {
			return err
		}
		deleted, err := tx.DeletedCompetition(competitionID)
		if err != nil {
			return err
		}
		handle, err := freeHandle(deleted.Handle, func(handle string) (string, error) {
			return tx.CompetitionByHandle(teamID, handle)
		})
		if err != nil {
			return err
		}
		if err := tx.RestoreCompetition(competitionID, handle); err != nil {
			return err
		}
		if restored, err = tx.Competition(competitionID); err != nil {
			return err
		}
		return recordCompetitionDeletion(tx, actor, teamID, competitionID, "restored", handle, restored.Name)
	})
	return restored, err
}

func recordCompetitionDeletion(
	tx *store.Tx, actor Actor, teamID, competitionID, change, handle, name string,
) error {
	competition := model.Competition{CompetitionSummary: model.CompetitionSummary{ID: competitionID, TeamID: teamID}}
	return recordCompetition(tx, actor, competition, model.EventData{"change": change, "handle": handle, "name": name})
}

// purgeDeletedCompetitions removes each one in a transaction of its own, so that a failure does not keep the others.
func (s *Service) purgeDeletedCompetitions(ctx context.Context) {
	var ids []string
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		ids, err = tx.CompetitionsDeletedBy(tx.Now().Add(-deletionRetention))
		return err
	})
	if err != nil && ctx.Err() == nil {
		log.Error("competition_deletion", "list competitions due for purge failed, %v", err)
	}
	for _, id := range ids {
		err := s.write(ctx, func(tx *store.Tx) error { return purgeCompetition(tx, id) })
		if err != nil && ctx.Err() == nil {
			log.Error("competition_deletion", "purge competition %s failed, %v", id, err)
		}
	}
}

func purgeCompetition(tx *store.Tx, competitionID string) error {
	// The competition can have been restored since it was found due.
	teamID, err := tx.CompetitionDeletedBy(competitionID, tx.Now().Add(-deletionRetention))
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	deleted, err := tx.DeletedCompetition(competitionID)
	if err != nil {
		return err
	}
	// The event of a team names a user or CTFd, so the removal is that of the one who deleted.
	deleter := Actor{user: model.User{ID: deleted.DeletedBy.ID}}
	err = recordCompetitionDeletion(tx, deleter, teamID, competitionID, "purged", deleted.Handle, deleted.Name)
	if err != nil {
		return err
	}
	return tx.PurgeCompetition(competitionID)
}
