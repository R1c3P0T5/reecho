package service

import (
	"context"
	"errors"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var (
	ErrInvalidHandle = errors.New(
		"the handle must be 1 to 32 letters, digits, dots, dashes or underscores, and more than one or two dots")
	ErrHandleTaken = errors.New("another team has this handle")
)

// CreateTeam takes the handle and the name of the draft.
func (s *Service) CreateTeam(ctx context.Context, actor Actor, draft model.Team) (team model.Team, err error) {
	if err := authorize(actor, createTeam, noRole); err != nil {
		return model.Team{}, err
	}
	if draft.Name, err = trimTitle(draft.Name); err != nil {
		return model.Team{}, err
	}
	err = s.store.Write(ctx, func(tx *store.Tx) error {
		if err := checkHandle(tx, draft); err != nil {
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
			if err := checkHandle(tx, team); err != nil {
				return err
			}
		}
		changed := changedFields([]fieldChange{
			{"name", current.Name, team.Name},
			{"handle", current.Handle, team.Handle},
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

func checkHandle(tx *store.Tx, team model.Team) error {
	// Browsers resolve . and .. in an address.
	if !namePattern.MatchString(team.Handle) || team.Handle == "." || team.Handle == ".." {
		return ErrInvalidHandle
	}
	owner, err := tx.TeamByHandle(team.Handle)
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	if owner != team.ID {
		return ErrHandleTaken
	}
	return nil
}
