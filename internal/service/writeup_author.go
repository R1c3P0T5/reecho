package service

import (
	"context"
	"errors"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var (
	ErrChallengeUnsolved     = errors.New("only a solved challenge has a writeup author")
	ErrWriteupAuthorAssigned = errors.New("the writeup already has an author")
)

const (
	maxWriteupsDue = 50
	// writeupsDueAfterEnd is how long after its end a competition still lists writeups to write.
	writeupsDueAfterEnd = 30 * 24 * time.Hour
)

// WriteupsDue returns the solved challenges without a complete writeup whose writeup author is the actor.
func (s *Service) WriteupsDue(ctx context.Context, actor Actor) (due []model.WriteupDue, err error) {
	if err := authorize(actor, viewOwnWriteups, noRole); err != nil {
		return nil, err
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		incomplete, err := tx.SolvedWithIncompleteWriteup(actor.user.ID, tx.Now().Add(-writeupsDueAfterEnd))
		if err != nil {
			return err
		}
		challenges := make([]model.BoardChallenge, len(incomplete))
		for i, each := range incomplete {
			challenges[i].ID, challenges[i].State = each.Challenge.ID, model.StateSolved
		}
		// The actor is a member of every team in the list, and no other default author matters here.
		if err := addSolvers(tx, []string{actor.user.ID}, challenges); err != nil {
			return err
		}
		due = []model.WriteupDue{}
		for i, challenge := range challenges {
			if author := challenge.WriteupAuthor; author != nil && author.ID == actor.user.ID && len(due) < maxWriteupsDue {
				due = append(due, incomplete[i])
			}
		}
		return nil
	})
	return due, err
}

// NameWriteupAuthor makes the member the author of the writeup, whatever flags come later.
func (s *Service) NameWriteupAuthor(
	ctx context.Context, actor Actor, challengeID, userID string,
) (author *model.WriteupAuthor, err error) {
	return s.changeWriteupAuthor(ctx, actor, challengeID, naming(userID))
}

// NameUnassignedWriteupAuthor is NameWriteupAuthor for a writeup that nobody else has been given meanwhile.
func (s *Service) NameUnassignedWriteupAuthor(
	ctx context.Context, actor Actor, challengeID, userID string,
) (author *model.WriteupAuthor, err error) {
	name := naming(userID)
	return s.changeWriteupAuthor(ctx, actor, challengeID,
		func(tx *store.Tx, challenge model.Challenge, named string) (model.EventData, error) {
			current, err := writeupAuthor(tx, challenge)
			if err != nil {
				return nil, err
			}
			if current != nil && current.ID != userID {
				return nil, ErrWriteupAuthorAssigned
			}
			return name(tx, challenge, named)
		})
}

type authorChange func(tx *store.Tx, challenge model.Challenge, named string) (model.EventData, error)

func naming(userID string) authorChange {
	return func(tx *store.Tx, challenge model.Challenge, named string) (model.EventData, error) {
		if _, err := tx.MemberRole(challenge.TeamID, userID); err != nil {
			return nil, err
		}
		if named == userID {
			return nil, nil
		}
		return model.EventData{"user": userID}, tx.NameWriteupAuthor(challenge.ID, challenge.TeamID, userID)
	}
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
	ctx context.Context, actor Actor, challengeID string, change authorChange,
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
	if err != nil {
		return nil, err
	}
	solves, err := tx.CTFdSolvesOfChallenges([]string{challenge.ID})
	if err != nil {
		return nil, err
	}
	_, author := solverOf(challenge, solves, members)
	return defaultWriteupAuthor(author), nil
}

func defaultWriteupAuthor(author *model.UserIdentity) *model.WriteupAuthor {
	if author == nil {
		return nil
	}
	return &model.WriteupAuthor{UserIdentity: *author}
}

// addSolvers adds who solved each solved challenge and who writes its writeup. It reads only the ID, state and time of
// the state of each challenge, and the flags and claims of all solved ones at once, for a board of hundreds.
// The members are those who count as members of the team.
func addSolvers(tx *store.Tx, members []string, challenges []model.BoardChallenge) error {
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
	solves, err := tx.CTFdSolvesOfChallenges(solvedIDs)
	if err != nil {
		return err
	}
	movedBySync, err := tx.SolvedBySync(solvedIDs)
	if err != nil {
		return err
	}
	for i, listed := range challenges {
		if listed.State != model.StateSolved {
			continue
		}
		solved := model.Challenge{ChallengeSummary: listed.ChallengeSummary, Flags: flags[listed.ID]}
		// The board holds the active claims only.
		solved.Claims = claims[listed.ID]
		solver, author := solverOf(solved, solves, members)
		if solver.Name != "" {
			challenges[i].Solver = &solver
		}
		challenges[i].SolvedAt = solvedAt(listed.ChallengeSummary, solves, movedBySync)
		if chosen, ok := named[listed.ID]; ok {
			challenges[i].WriteupAuthor = &model.WriteupAuthor{UserIdentity: chosen, IsNamed: true}
			continue
		}
		challenges[i].WriteupAuthor = defaultWriteupAuthor(author)
	}
	return nil
}
