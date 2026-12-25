package service

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	maxChallengeNameCharacters = 100
	maxCategoryCharacters      = 100
	maxAuthorCharacters        = 200
	maxConnectionCharacters    = 500
	maxMarkdownBytes           = 64 * 1024
	maxPoints                  = 1_000_000
)

var (
	ErrInvalidChallengeName = fmt.Errorf(
		"the challenge name must have 1 to %d characters, a visible one among them, and no line breaks or control characters",
		maxChallengeNameCharacters)
	ErrInvalidCategory = fmt.Errorf(
		"the category must have at most %d characters and no line breaks or control characters", maxCategoryCharacters)
	ErrInvalidAuthor = fmt.Errorf(
		"the author must have at most %d characters and no line breaks or control characters", maxAuthorCharacters)
	ErrInvalidConnection = fmt.Errorf(
		"the connection must have at most %d characters and no line breaks or control characters", maxConnectionCharacters)
	ErrInvalidDescription  = fmt.Errorf("the description must have at most %d bytes", maxMarkdownBytes)
	ErrInvalidPoints       = fmt.Errorf("the points must be from 0 to %d", maxPoints)
	ErrVersionConflict     = errors.New("there is a newer version than the given one")
	ErrManagedByCTFd       = errors.New("CTFd manages this challenge, so only a sync changes these fields")
	ErrDeleteManagedByCTFd = errors.New(
		"CTFd manages this challenge and a sync would bring it back: close it with a reason instead")
)

func (s *Service) Challenge(
	ctx context.Context, actor Actor, challengeID string,
) (challenge model.Challenge, cursor int64, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err = authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		if challenge, err = tx.Challenge(challengeID); err != nil {
			return err
		}
		cursor, err = tx.LastSeq(challenge.TeamID)
		return err
	})
	return challenge, cursor, err
}

func (s *Service) Board(ctx context.Context, actor Actor, competitionID string) (board model.Board, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, viewTeam, competitionID)
		if err != nil {
			return err
		}
		board.Competition = model.BoardCompetition{
			ID: competition.ID, TeamID: competition.TeamID, Handle: competition.Handle, Name: competition.Name,
			StartsAt: competition.StartsAt, EndsAt: competition.EndsAt, FlagFormat: competition.FlagFormat,
		}
		if board.Cursor, err = tx.LastSeq(competition.TeamID); err != nil {
			return err
		}
		// A client may not read the connection.
		if actor.apiToken == nil {
			health, err := tx.CTFdHealth(tx.Now(), competitionID)
			if err != nil {
				return err
			}
			board.Competition.CTFdSyncFailing = slices.ContainsFunc(health, isFailingSync)
		}
		if board.Challenges, err = tx.Challenges(competitionID); err != nil {
			return err
		}
		members, err := tx.MemberIDs(competition.TeamID)
		if err != nil {
			return err
		}
		return addSolvers(tx, members, board.Challenges)
	})
	return board, err
}

// CreateChallenge uses the competition, name, category, author, points, connection and description of the draft.
func (s *Service) CreateChallenge(
	ctx context.Context, actor Actor, draft model.Challenge,
) (created model.Challenge, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, editChallenges, draft.CompetitionID)
		if err != nil {
			return err
		}
		draft.TeamID = competition.TeamID
		content := []any{"create challenge", draft}
		id, err := createOnce(tx, actor, content, func() (string, error) { return insertChallenge(tx, actor, draft) })
		if err != nil {
			return err
		}
		created, err = tx.Challenge(id)
		return err
	})
	return created, err
}

func insertChallenge(tx *store.Tx, actor Actor, draft model.Challenge) (id string, err error) {
	if err := validateChallenge(&draft); err != nil {
		return "", err
	}
	draft.State, draft.StateSince, draft.StateNote = model.StateOpen, tx.Now(), ""
	draft.Version = 1
	if draft.ID, err = tx.CreateChallenge(draft); err != nil {
		return "", err
	}
	if err := tx.AddRevision(draft.ID, []string{}, actor.author(), tx.Now()); err != nil {
		return "", err
	}
	return draft.ID, recordChallenge(tx, actor, draft, model.EventChallengeAdded, model.EventData{"name": draft.Name})
}

func (s *Service) EditChallenge(
	ctx context.Context, actor Actor, challengeID string, edit model.ChallengeEdit,
) (challenge model.Challenge, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		current, err := authorizeChallenge(tx, actor, editChallenges, challengeID)
		if err != nil {
			return err
		}
		if current.ManagedBy == model.ManagedByPlatform {
			return ErrManagedByCTFd
		}
		if edit.Version != current.Version {
			return ErrVersionConflict
		}
		edited := applyEdit(current, edit)
		if err := validateChallenge(&edited); err != nil {
			return err
		}
		if err := saveEdit(tx, actor, current, edited); err != nil {
			return err
		}
		challenge, err = tx.Challenge(challengeID)
		return err
	})
	return challenge, err
}

func applyEdit(challenge model.Challenge, edit model.ChallengeEdit) model.Challenge {
	setIfGiven(&challenge.Name, edit.Name)
	setIfGiven(&challenge.Category, edit.Category)
	setIfGiven(&challenge.Author, edit.Author)
	setIfGiven(&challenge.Description, edit.Description)
	setIfGiven(&challenge.Connection, edit.Connection)
	setIfGiven(&challenge.Points, edit.Points)
	return challenge
}

func setIfGiven[T any](field, value *T) {
	if value != nil {
		*field = *value
	}
}

// saveEdit adds a revision unless only the points differ.
func saveEdit(tx *store.Tx, actor Actor, current, edited model.Challenge) error {
	revised := revisedFields(current, edited)
	changed := changedFields([]fieldChange{
		{"name", current.Name, edited.Name},
		{"category", current.Category, edited.Category},
		{"author", current.Author, edited.Author},
		{"connection", current.Connection, edited.Connection},
		{"points", current.Points, edited.Points},
	})
	if current.Description != edited.Description {
		// The revisions keep the text.
		changed["description"] = model.EventData{}
	}
	if len(changed) == 0 {
		return nil
	}

	if len(revised) > 0 {
		edited.Version++
	}
	if err := tx.UpdateChallenge(edited); err != nil {
		return err
	}
	if len(revised) > 0 {
		if err := tx.AddRevision(edited.ID, revised, actor.author(), tx.Now()); err != nil {
			return err
		}
	}
	if err := tx.RestartClaim(edited.ID, actor.author()); err != nil {
		return err
	}
	return recordChallenge(tx, actor, edited, model.EventChallengeUpdated,
		model.EventData{"version": edited.Version, "changed": changed})
}

func revisedFields(before, after model.Challenge) (fields []string) {
	for _, field := range []struct{ name, before, after string }{
		{"name", before.Name, after.Name},
		{"category", before.Category, after.Category},
		{"author", before.Author, after.Author},
		{"description", before.Description, after.Description},
		{"connection", before.Connection, after.Connection},
	} {
		if field.before != field.after {
			fields = append(fields, field.name)
		}
	}
	return fields
}

func (s *Service) DeleteChallenge(ctx context.Context, actor Actor, challengeID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, deleteChallenge, challengeID)
		if err != nil {
			return err
		}
		if challenge.ManagedBy == model.ManagedByPlatform {
			return ErrDeleteManagedByCTFd
		}
		if err := tx.DeleteChallenge(challengeID); err != nil {
			return err
		}
		return recordDeletedChallenge(tx, actor, challenge)
	})
}

func authorizeChallenge(
	tx *store.Tx, actor Actor, act action, challengeID string,
) (challenge model.Challenge, err error) {
	challenge, err = tx.ChallengeWithoutFindings(challengeID)
	if errors.Is(err, store.ErrNotFound) {
		return model.Challenge{}, authorize(actor, act, noRole)
	}
	if err != nil {
		return model.Challenge{}, err
	}
	return challenge, authorizeInCompetition(tx, actor, act, challenge.TeamID, challenge.CompetitionID)
}

func validateChallenge(c *model.Challenge) (err error) {
	if c.Name, err = trimName(c.Name, maxChallengeNameCharacters, ErrInvalidChallengeName); err != nil {
		return err
	}
	if c.Category, err = trimLine(c.Category, maxCategoryCharacters, ErrInvalidCategory); err != nil {
		return err
	}
	if c.Author, err = trimLine(c.Author, maxAuthorCharacters, ErrInvalidAuthor); err != nil {
		return err
	}
	if c.Connection, err = trimLine(c.Connection, maxConnectionCharacters, ErrInvalidConnection); err != nil {
		return err
	}
	if len(c.Description) > maxMarkdownBytes {
		return ErrInvalidDescription
	}
	if c.Points != nil && (*c.Points < 0 || *c.Points > maxPoints) {
		return ErrInvalidPoints
	}
	return nil
}
