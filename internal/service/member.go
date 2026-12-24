package service

import (
	"context"
	"errors"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrLastCaptain = errors.New("the team must keep a captain")

func (s *Service) SetMemberRole(
	ctx context.Context, actor Actor, teamID, userID string, role model.Role,
) (team model.Team, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, manageMembers, teamID); err != nil {
			return err
		}
		if err := tx.SetMemberRole(teamID, userID, role); err != nil {
			return err
		}
		if err := requireCaptain(tx, teamID); err != nil {
			return err
		}
		team, err = tx.Team(teamID)
		return err
	})
	return team, err
}

func (s *Service) RemoveMember(ctx context.Context, actor Actor, teamID, userID string) error {
	act := manageMembers
	if userID == actor.user.ID {
		act = leaveTeam
	}
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, act, teamID); err != nil {
			return err
		}
		if err := tx.RemoveMember(teamID, userID); err != nil {
			return err
		}
		return requireCaptain(tx, teamID)
	})
}

// requireCaptain runs after a change, so that its error rolls the change back.
func requireCaptain(tx *store.Tx, teamID string) error {
	found, err := tx.HasCaptain(teamID)
	if err != nil {
		return err
	}
	if !found {
		return ErrLastCaptain
	}
	return nil
}
