package service

import (
	"context"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func (s *Service) CreateTeam(ctx context.Context, actor Actor, name string) (team model.Team, err error) {
	if err := authorize(actor, createTeam, noRole); err != nil {
		return model.Team{}, err
	}
	if name, err = trimTitle(name); err != nil {
		return model.Team{}, err
	}
	err = s.store.Write(ctx, func(tx *store.Tx) error {
		id, err := tx.CreateTeam(name)
		if err != nil {
			return err
		}
		if err := tx.AddMember(id, actor.user.ID, model.RoleCaptain, nil); err != nil {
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

func (s *Service) RenameTeam(ctx context.Context, actor Actor, teamID string, name string) (team model.Team, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, renameTeam, teamID); err != nil {
			return err
		}
		name, err := trimTitle(name)
		if err != nil {
			return err
		}
		if err := tx.RenameTeam(teamID, name); err != nil {
			return err
		}
		team, err = tx.Team(teamID)
		return err
	})
	return team, err
}
