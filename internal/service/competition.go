package service

import (
	"context"
	"errors"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrInvalidTimes = errors.New("the end must be after the start, both within the years 0 to 9999 in UTC")

func (s *Service) Competitions(
	ctx context.Context, actor Actor, teamID string,
) (competitions []model.Competition, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, viewTeam, teamID); err != nil {
			return err
		}
		competitions, err = tx.Competitions(teamID)
		return err
	})
	return competitions, err
}

// CreateCompetition ignores the ID of the draft.
func (s *Service) CreateCompetition(
	ctx context.Context, actor Actor, draft model.Competition,
) (created model.Competition, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, editCompetitions, draft.TeamID); err != nil {
			return err
		}
		if err := validateCompetition(&draft); err != nil {
			return err
		}
		id, err := tx.CreateCompetition(draft)
		if err != nil {
			return err
		}
		created, err = tx.Competition(id)
		return err
	})
	return created, err
}

// UpdateCompetition replaces the name and both times. A competition stays in its team.
func (s *Service) UpdateCompetition(
	ctx context.Context, actor Actor, edited model.Competition,
) (updated model.Competition, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeCompetition(tx, actor, editCompetitions, edited.ID); err != nil {
			return err
		}
		if err := validateCompetition(&edited); err != nil {
			return err
		}
		if err := tx.UpdateCompetition(edited); err != nil {
			return err
		}
		updated, err = tx.Competition(edited.ID)
		return err
	})
	return updated, err
}

func (s *Service) DeleteCompetition(ctx context.Context, actor Actor, competitionID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeCompetition(tx, actor, deleteCompetition, competitionID); err != nil {
			return err
		}
		return tx.DeleteCompetition(competitionID)
	})
}

func authorizeCompetition(tx *store.Tx, actor Actor, act action, competitionID string) error {
	competition, err := tx.Competition(competitionID)
	if errors.Is(err, store.ErrNotFound) {
		return authorize(actor, act, noRole)
	}
	if err != nil {
		return err
	}
	return authorizeInTeam(tx, actor, act, competition.TeamID)
}

func validateCompetition(c *model.Competition) (err error) {
	if c.Name, err = trimTitle(c.Name); err != nil {
		return err
	}
	if !hasJSONYear(c.StartsAt) || !hasJSONYear(c.EndsAt) {
		return ErrInvalidTimes
	}
	// The database keeps whole seconds.
	if c.StartsAt != nil && c.EndsAt != nil && c.EndsAt.Unix() <= c.StartsAt.Unix() {
		return ErrInvalidTimes
	}
	return nil
}

// An offset can move a valid time outside the years that time.Time encodes as JSON.
func hasJSONYear(t *time.Time) bool {
	return t == nil || t.UTC().Year() >= 0 && t.UTC().Year() <= 9999
}
