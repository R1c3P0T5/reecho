package service

import (
	"context"
	"errors"
	"slices"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrInvalidTimes = errors.New("the end must be after the start, both within the years 0 to 9999 in UTC")

func (s *Service) Competitions(
	ctx context.Context, actor Actor, teamID string,
) (competitions []model.CompetitionSummary, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, viewTeam, teamID); err != nil {
			return err
		}
		competitions, err = tx.Competitions(teamID)
		competitions = slices.DeleteFunc(competitions, func(c model.CompetitionSummary) bool { return !actor.reaches(c.ID) })
		return err
	})
	return competitions, err
}

func (s *Service) Competition(
	ctx context.Context, actor Actor, competitionID string,
) (competition model.Competition, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		competition, err = authorizeCompetition(tx, actor, viewTeam, competitionID)
		return err
	})
	return competition, err
}

// CreateCompetition ignores the ID of the draft.
func (s *Service) CreateCompetition(
	ctx context.Context, actor Actor, draft model.Competition,
) (created model.Competition, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, editCompetitions, draft.TeamID); err != nil {
			return err
		}
		if err := checkCompetition(tx, &draft); err != nil {
			return err
		}
		id, err := tx.CreateCompetition(draft)
		if err != nil {
			return err
		}
		if created, err = tx.Competition(id); err != nil {
			return err
		}
		return recordCompetition(tx, actor, created, model.EventData{
			"change": "added", "handle": created.Handle, "name": created.Name,
		})
	})
	return created, err
}

func (s *Service) UpdateCompetition(
	ctx context.Context, actor Actor, competitionID string, edit model.CompetitionEdit,
) (updated model.Competition, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		current, err := authorizeCompetition(tx, actor, editCompetitions, competitionID)
		if err != nil {
			return err
		}
		if edit.Version != current.Version {
			return ErrVersionConflict
		}
		edited := applyCompetitionEdit(current, edit)
		if err := checkCompetition(tx, &edited); err != nil {
			return err
		}
		changed := changedCompetitionFields(current, edited)
		if len(changed) == 0 {
			updated = current
			return nil
		}
		edited.Version++
		if err := tx.UpdateCompetition(edited); err != nil {
			return err
		}
		if updated, err = tx.Competition(competitionID); err != nil {
			return err
		}
		return recordCompetition(tx, actor, updated, model.EventData{
			"change": "updated", "version": updated.Version, "changed": changed,
		})
	})
	return updated, err
}

func applyCompetitionEdit(competition model.Competition, edit model.CompetitionEdit) model.Competition {
	competition.Name, competition.StartsAt, competition.EndsAt = edit.Name, edit.StartsAt, edit.EndsAt
	setIfGiven(&competition.Handle, edit.Handle)
	setIfGiven(&competition.Format, edit.Format)
	setIfGiven(&competition.Website, edit.Website)
	setIfGiven(&competition.CTFtimeURL, edit.CTFtimeURL)
	setIfGiven(&competition.Weight, edit.Weight)
	setIfGiven(&competition.TeamSize, edit.TeamSize)
	setIfGiven(&competition.FlagFormat, edit.FlagFormat)
	setIfGiven(&competition.Links, edit.Links)
	setIfGiven(&competition.Description, edit.Description)
	return competition
}

func changedCompetitionFields(before, after model.Competition) model.EventData {
	changed := changedFields([]fieldChange{
		{"handle", before.Handle, after.Handle},
		{"name", before.Name, after.Name},
		{"starts_at", before.StartsAt, after.StartsAt},
		{"ends_at", before.EndsAt, after.EndsAt},
		{"format", before.Format, after.Format},
		{"ctftime_url", before.CTFtimeURL, after.CTFtimeURL},
		{"weight", before.Weight, after.Weight},
		{"team_size", before.TeamSize, after.TeamSize},
	})
	// The event only names the fields that can hold long text or, by mistake, a flag.
	for name := range changedFields([]fieldChange{
		{"website", before.Website, after.Website},
		{"flag_format", before.FlagFormat, after.FlagFormat},
		{"links", before.Links, after.Links},
		{"description", before.Description, after.Description},
	}) {
		changed[name] = model.EventData{}
	}
	return changed
}

func (s *Service) DeleteCompetition(ctx context.Context, actor Actor, competitionID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, deleteCompetition, competitionID)
		if err != nil {
			return err
		}
		deleted := model.EventData{
			"change": "deleted", "handle": competition.Handle, "name": competition.Name,
		}
		if err := recordCompetition(tx, actor, competition, deleted); err != nil {
			return err
		}
		if err := recordDeletedChallenges(tx, actor, competition); err != nil {
			return err
		}
		return tx.DeleteCompetition(competitionID)
	})
}

func recordDeletedChallenges(tx *store.Tx, actor Actor, competition model.Competition) error {
	challenges, err := tx.Challenges(competition.ID)
	if err != nil {
		return err
	}
	for _, deleted := range challenges {
		challenge := model.Challenge{
			ChallengeSummary: deleted.ChallengeSummary, TeamID: competition.TeamID, CompetitionID: competition.ID,
		}
		if err := recordDeletedChallenge(tx, actor, challenge); err != nil {
			return err
		}
	}
	return nil
}

func authorizeCompetition(
	tx *store.Tx, actor Actor, act action, competitionID string,
) (competition model.Competition, err error) {
	competition, err = tx.Competition(competitionID)
	if errors.Is(err, store.ErrNotFound) {
		return model.Competition{}, authorize(actor, act, noRole)
	}
	if err != nil {
		return model.Competition{}, err
	}
	return competition, authorizeInCompetition(tx, actor, act, competition.TeamID, competitionID)
}

func checkCompetition(tx *store.Tx, c *model.Competition) (err error) {
	if c.Name, err = trimTitle(c.Name); err != nil {
		return err
	}
	err = checkHandle(c.Handle, c.ID, func(handle string) (string, error) {
		return tx.CompetitionByHandle(c.TeamID, handle)
	})
	if err != nil {
		return err
	}
	if !hasJSONYear(c.StartsAt) || !hasJSONYear(c.EndsAt) {
		return ErrInvalidTimes
	}
	c.StartsAt, c.EndsAt = wholeSeconds(c.StartsAt), wholeSeconds(c.EndsAt)
	if c.StartsAt != nil && c.EndsAt != nil && !c.EndsAt.After(*c.StartsAt) {
		return ErrInvalidTimes
	}
	return checkCompetitionDetails(c)
}

// wholeSeconds returns the time as the database keeps it.
func wholeSeconds(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	return new(time.Unix(t.Unix(), 0).UTC())
}

// An offset can move a valid time outside the years that time.Time encodes as JSON.
func hasJSONYear(t *time.Time) bool {
	return t == nil || t.UTC().Year() >= 0 && t.UTC().Year() <= 9999
}
