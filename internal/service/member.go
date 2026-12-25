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
		member, err := tx.Member(teamID, userID)
		if err != nil {
			return err
		}
		if member.Role != role {
			if err := changeRole(tx, actor, teamID, member, role); err != nil {
				return err
			}
		}
		team, err = tx.Team(teamID)
		return err
	})
	return team, err
}

func changeRole(tx *store.Tx, actor Actor, teamID string, member model.Member, role model.Role) error {
	if err := tx.SetMemberRole(teamID, member.ID, role); err != nil {
		return err
	}
	changed := model.EventData{"user": member.ID, "from": member.Role, "to": role}
	if err := recordMember(tx, actor, teamID, changed); err != nil {
		return err
	}
	if member.Role != model.RoleCaptain {
		return nil
	}
	return requireCaptain(tx, teamID)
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
		member, err := tx.Member(teamID, userID)
		if err != nil {
			return err
		}
		if err := tx.RemoveMember(teamID, userID); err != nil {
			return err
		}
		// The team no longer lists the member, so the event keeps the name.
		removed := model.EventData{"user": userID, "name": member.Name, "from": member.Role, "to": nil}
		if err := recordMember(tx, actor, teamID, removed); err != nil {
			return err
		}
		if err := unassignRemovedMember(tx, actor, teamID, userID); err != nil {
			return err
		}
		if err := tx.EndClaimsOfUser(teamID, userID, model.ClaimLeft); err != nil {
			return err
		}
		if err := revokeAPITokensOfRemovedMember(tx, actor, teamID, userID); err != nil {
			return err
		}
		if member.Role != model.RoleCaptain {
			return nil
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
