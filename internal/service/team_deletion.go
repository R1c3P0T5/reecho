package service

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	// What was deleted can be restored for this long.
	deletionRetention = 30 * 24 * time.Hour
	purgeInterval     = time.Hour
)

// DeleteTeam ends all access to the team. PurgeDeleted removes it after deletionRetention.
func (s *Service) DeleteTeam(ctx context.Context, actor Actor, teamID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, deleteTeam, teamID); err != nil {
			return err
		}
		team, err := tx.Team(teamID)
		if err != nil {
			return err
		}
		if err := recordTeamDeletion(tx, actor, model.EventTeamDeleted, team, "deleted"); err != nil {
			return err
		}
		return tx.DeleteTeam(teamID, actor.user.ID)
	})
}

// DeletedTeams returns the teams that the actor can restore.
func (s *Service) DeletedTeams(ctx context.Context, actor Actor) (teams []model.DeletedTeam, err error) {
	if err := authorize(actor, viewDeletedTeams, noRole); err != nil {
		return nil, err
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		teams, err = tx.DeletedTeams(actor.user.ID, tx.Now().Add(-deletionRetention))
		for i := range teams {
			teams[i].PurgedAt = teams[i].DeletedAt.Add(deletionRetention)
		}
		return err
	})
	return teams, err
}

// RestoreTeam gives the team another handle when its own is taken.
func (s *Service) RestoreTeam(ctx context.Context, actor Actor, teamID string) (team model.Team, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		role, err := tx.DeletedTeamRole(teamID, actor.user.ID)
		if err != nil && !errors.Is(err, store.ErrNotFound) {
			return err
		}
		// Only a captain learns that the team was deleted.
		if role != model.RoleCaptain {
			role = noRole
		}
		if err := authorize(actor, restoreTeam, role); err != nil {
			return err
		}
		deleted, err := tx.DeletedTeam(teamID, tx.Now().Add(-deletionRetention))
		if err != nil {
			return err
		}
		handle, err := freeHandle(deleted.Handle, tx.TeamByHandle)
		if err != nil {
			return err
		}
		if err := tx.RestoreTeam(teamID, handle); err != nil {
			return err
		}
		if team, err = tx.Team(teamID); err != nil {
			return err
		}
		return recordTeamDeletion(tx, actor, model.EventTeamRestored, team, "restored")
	})
	return team, err
}

// recordTeamDeletion writes to the system log too, which is all that stays after a purge.
func recordTeamDeletion(
	tx *store.Tx, actor Actor, system model.SystemEventType, team model.Team, change string,
) error {
	competitions, err := tx.Competitions(team.ID)
	if err != nil {
		return err
	}
	data := model.EventData{
		"name": team.Name, "handle": team.Handle,
		"members": len(team.Members), "competitions": len(competitions),
	}
	inTeam := model.Event{TeamID: team.ID, Type: model.EventTeamChanged, Data: model.EventData{"change": change}}
	if err := record(tx, actor, inTeam); err != nil {
		return err
	}
	data["team"] = team.ID
	return recordSystem(tx, actor, model.SystemEvent{Type: system, Data: data})
}

// PurgeDeleted removes what was deleted and whose time to be restored has passed, until ctx ends.
func (s *Service) PurgeDeleted(ctx context.Context) {
	ticker := time.NewTicker(purgeInterval)
	defer ticker.Stop()
	for {
		// The first purge waits too, so that a restored backup or a wrong clock at boot leaves time to act.
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
		if err := s.purgeDeleted(ctx); err != nil && ctx.Err() == nil {
			log.Error("team_deletion", "purge deleted teams failed, %v", err)
		}
	}
}

// purgeDeleted removes each one in a transaction of its own, so that a failure does not keep the others.
func (s *Service) purgeDeleted(ctx context.Context) error {
	var teams []model.DeletedTeam
	s.purgeDeletedCompetitions(ctx)
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		teams, err = tx.TeamsDeletedBy(tx.Now().Add(-deletionRetention))
		return err
	})
	if err != nil {
		return err
	}
	var failures []error
	for _, deleted := range teams {
		if err := s.write(ctx, func(tx *store.Tx) error { return purgeTeam(tx, deleted.ID) }); err != nil {
			failures = append(failures, fmt.Errorf("team %s, %w", deleted.ID, err))
		}
	}
	return errors.Join(failures...)
}

func purgeTeam(tx *store.Tx, teamID string) error {
	// The team can have been restored since it was found due.
	deleted, err := tx.TeamDeletedBy(teamID, tx.Now().Add(-deletionRetention))
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	team, err := tx.Team(teamID)
	if err != nil {
		return err
	}
	competitions, err := tx.Competitions(team.ID)
	if err != nil {
		return err
	}
	purged := model.SystemEvent{Type: model.EventTeamPurged, Data: model.EventData{
		"team": team.ID, "name": team.Name, "handle": deleted.Handle,
		"members": len(team.Members), "competitions": len(competitions),
	}}
	if err := recordSystem(tx, Actor{}, purged); err != nil {
		return err
	}
	return tx.PurgeTeam(team.ID)
}
