package service

import (
	"context"
	"errors"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrChallengeUnsolved = errors.New("only a solved challenge has a writeup author")

// NameWriteupAuthor makes the member the author of the writeup, whatever flags come later.
func (s *Service) NameWriteupAuthor(
	ctx context.Context, actor Actor, challengeID, userID string,
) (author *model.WriteupAuthor, err error) {
	return s.changeWriteupAuthor(ctx, actor, challengeID,
		func(tx *store.Tx, challenge model.Challenge, named string) (model.EventData, error) {
			if _, err := tx.MemberRole(challenge.TeamID, userID); err != nil {
				return nil, err
			}
			if named == userID {
				return nil, nil
			}
			return model.EventData{"user": userID}, tx.NameWriteupAuthor(challengeID, challenge.TeamID, userID)
		})
}

// ResetWriteupAuthor returns the writeup to its default author.
func (s *Service) ResetWriteupAuthor(
	ctx context.Context, actor Actor, challengeID string,
) (author *model.WriteupAuthor, err error) {
	return s.changeWriteupAuthor(ctx, actor, challengeID,
		func(tx *store.Tx, _ model.Challenge, named string) (model.EventData, error) {
			if named == "" {
				return nil, nil
			}
			return model.EventData{"user": nil}, tx.ResetWriteupAuthor(challengeID)
		})
}

// changeWriteupAuthor records what change returns, which is nil when nothing changed.
func (s *Service) changeWriteupAuthor(
	ctx context.Context, actor Actor, challengeID string,
	change func(tx *store.Tx, challenge model.Challenge, named string) (model.EventData, error),
) (author *model.WriteupAuthor, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, nameWriteupAuthor, challengeID)
		if err != nil {
			return err
		}
		if challenge.State != model.StateSolved {
			return ErrChallengeUnsolved
		}
		named, err := tx.NamedWriteupAuthor(challengeID)
		if err != nil && !errors.Is(err, store.ErrNotFound) {
			return err
		}
		data, err := change(tx, challenge, named.ID)
		if err != nil {
			return err
		}
		if data != nil {
			if err := recordChallenge(tx, actor, challenge, model.EventWriteupAuthorChanged, data); err != nil {
				return err
			}
		}
		author, err = writeupAuthor(tx, challenge)
		return err
	})
	return author, err
}

// writeupAuthor needs the claims of the challenge.
func writeupAuthor(tx *store.Tx, challenge model.Challenge) (*model.WriteupAuthor, error) {
	named, err := tx.NamedWriteupAuthor(challenge.ID)
	if err == nil {
		return &model.WriteupAuthor{UserIdentity: named, IsNamed: true}, nil
	}
	if !errors.Is(err, store.ErrNotFound) {
		return nil, err
	}
	if challenge.Flags, err = tx.Flags(challenge.ID); err != nil {
		return nil, err
	}
	members, err := tx.MemberIDs(challenge.TeamID)
	return defaultWriteupAuthor(challenge, members), err
}

// defaultWriteupAuthor is the solver while still a member. It needs what solverOf needs.
func defaultWriteupAuthor(challenge model.Challenge, members []string) *model.WriteupAuthor {
	solver, ok := solverOf(challenge)
	if !ok || !slices.Contains(members, solver.ID) {
		return nil
	}
	return &model.WriteupAuthor{UserIdentity: solver}
}

// addWriteupAuthors reads only the ID and state of each challenge, and the flags and claims of all solved ones at
// once, for a board of hundreds. The members are those who can be a default author.
func addWriteupAuthors(tx *store.Tx, members []string, challenges []model.BoardChallenge) error {
	var solvedIDs []string
	for _, listed := range challenges {
		if listed.State == model.StateSolved {
			solvedIDs = append(solvedIDs, listed.ID)
		}
	}
	named, err := tx.NamedWriteupAuthors(solvedIDs)
	if err != nil {
		return err
	}
	flags, err := tx.FlagsOfChallenges(solvedIDs)
	if err != nil {
		return err
	}
	claims, err := tx.ClaimsOfChallenges(solvedIDs)
	if err != nil {
		return err
	}
	for i, listed := range challenges {
		if listed.State != model.StateSolved {
			continue
		}
		if author, ok := named[listed.ID]; ok {
			challenges[i].WriteupAuthor = &model.WriteupAuthor{UserIdentity: author, IsNamed: true}
			continue
		}
		solved := model.Challenge{ChallengeSummary: listed.ChallengeSummary, Flags: flags[listed.ID]}
		// The board holds the active claims only.
		solved.Claims = claims[listed.ID]
		challenges[i].WriteupAuthor = defaultWriteupAuthor(solved, members)
	}
	return nil
}
