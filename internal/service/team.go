package service

import (
	"context"
	"fmt"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	minTeamClaimMinutes = 15
	maxTeamClaimMinutes = 24 * 60
)

var ErrInvalidTeamClaimMinutes = fmt.Errorf(
	"the claim time of the team must be from %d to %d minutes", minTeamClaimMinutes, maxTeamClaimMinutes)

// CreateTeam takes the handle and the name of the draft.
func (s *Service) CreateTeam(ctx context.Context, actor Actor, draft model.Team) (team model.Team, err error) {
	if err := authorize(actor, createTeam, noRole); err != nil {
		return model.Team{}, err
	}
	if draft.Name, err = trimTitle(draft.Name); err != nil {
		return model.Team{}, err
	}
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := checkHandle(draft.Handle, draft.ID, tx.TeamByHandle); err != nil {
			return err
		}
		id, err := tx.CreateTeam(draft)
		if err != nil {
			return err
		}
		if err := tx.AddMember(id, actor.user.ID, model.RoleCaptain, nil); err != nil {
			return err
		}
		added := changedFields([]fieldChange{{"name", nil, draft.Name}, {"handle", nil, draft.Handle}})
		if err := recordTeam(tx, actor, id, added); err != nil {
			return err
		}
		joined := model.EventData{"user": actor.user.ID, "from": nil, "to": model.RoleCaptain}
		if err := recordMember(tx, actor, id, joined); err != nil {
			return err
		}
		team, err = tx.Team(id)
		return err
	})
	return team, err
}

func (s *Service) Team(ctx context.Context, actor Actor, teamID string) (team model.Team, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, viewTeam, teamID); err != nil {
			return err
		}
		team, err = tx.Team(teamID)
		return err
	})
	return team, err
}

func (s *Service) UpdateTeam(
	ctx context.Context, actor Actor, teamID string, edit model.TeamEdit,
) (team model.Team, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, editTeam, teamID); err != nil {
			return err
		}
		if team, err = tx.Team(teamID); err != nil {
			return err
		}
		current := team
		if edit.Name != nil {
			if team.Name, err = trimTitle(*edit.Name); err != nil {
				return err
			}
		}
		if edit.Handle != nil {
			team.Handle = *edit.Handle
			if err := checkHandle(team.Handle, team.ID, tx.TeamByHandle); err != nil {
				return err
			}
		}
		if edit.ClaimMinutes != nil {
			team.ClaimMinutes = *edit.ClaimMinutes
			if team.ClaimMinutes < minTeamClaimMinutes || team.ClaimMinutes > maxTeamClaimMinutes {
				return ErrInvalidTeamClaimMinutes
			}
		}
		changed := changedFields([]fieldChange{
			{"name", current.Name, team.Name},
			{"handle", current.Handle, team.Handle},
			{"claim_minutes", current.ClaimMinutes, team.ClaimMinutes},
		})
		if len(changed) == 0 {
			return nil
		}
		if err := tx.UpdateTeam(team); err != nil {
			return err
		}
		return recordTeam(tx, actor, teamID, changed)
	})
	return team, err
}
