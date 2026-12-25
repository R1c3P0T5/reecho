package service

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	maxFindingTitleCharacters = 200
	maxFindingsOfChallenge    = 500
	maxBasedOn                = 20
)

var (
	ErrInvalidFindingTitle = fmt.Errorf(
		"the title must have 1 to %d characters, a visible one among them, and no line breaks or control characters",
		maxFindingTitleCharacters)
	ErrInvalidFindingBody = fmt.Errorf("the body must have at most %d bytes", maxMarkdownBytes)
	ErrInvalidBasedOn     = fmt.Errorf(
		"based_on can name only earlier findings of the same challenge, and at most %d", maxBasedOn)
	ErrTooManyFindings = fmt.Errorf("a challenge can have at most %d findings", maxFindingsOfChallenge)
	ErrFindingNotOpen  = errors.New("only an open finding can be edited")
)

// AddFinding uses the title, body and based_on of the draft.
func (s *Service) AddFinding(
	ctx context.Context, actor Actor, challengeID string, draft model.Finding,
) (added model.Finding, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeFindings(tx, actor, editChallenges, challengeID)
		if err != nil {
			return err
		}
		content := []any{"add finding", challengeID, draft}
		object, err := createOnce(tx, actor, content, func() (string, error) {
			number, err := insertFinding(tx, actor, challenge, draft)
			return strconv.FormatInt(number, 10), err
		})
		if err != nil {
			return err
		}
		number, err := strconv.ParseInt(object, 10, 64)
		if err != nil {
			return err
		}
		added, err = tx.Finding(challengeID, number)
		return err
	})
	return added, err
}

func insertFinding(
	tx *store.Tx, actor Actor, challenge model.Challenge, draft model.Finding,
) (number int64, err error) {
	if len(challenge.Findings) == maxFindingsOfChallenge {
		return 0, ErrTooManyFindings
	}
	draft.Number = int64(len(challenge.Findings)) + 1
	if err := validateFinding(&draft); err != nil {
		return 0, err
	}
	draft.Actor, draft.At = actor.author(), tx.Now()
	draft.Status, draft.Version = model.FindingOpen, 1
	if err := tx.CreateFinding(challenge, draft); err != nil {
		return 0, err
	}
	if err := recordFinding(tx, actor, challenge, model.EventFindingAdded, draft.Number); err != nil {
		return 0, err
	}
	return draft.Number, continueWork(tx, actor, challenge)
}

// continueWork renews the claim of the actor, or makes one on a challenge that is not finished.
func continueWork(tx *store.Tx, actor Actor, challenge model.Challenge) error {
	claimed := slices.ContainsFunc(challenge.Claims, func(c model.Claim) bool {
		return c.EndedAt == nil && c.Actor.Is(actor.author())
	})
	if claimed || isFinished(challenge.State) {
		return tx.RestartClaim(challenge.ID, actor.author())
	}
	_, _, err := claimChallenge(tx, actor, challenge, nil, nil, nil)
	return err
}

// EditFinding refuses a judged finding, because its verdict would then be about other content.
func (s *Service) EditFinding(
	ctx context.Context, actor Actor, challengeID string, number int64, edit model.FindingEdit,
) (finding model.Finding, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, current, err := findingOf(tx, actor, editChallenges, challengeID, number)
		if err != nil {
			return err
		}
		if !actor.owns(current.Actor) {
			if err := authorizeInTeam(tx, actor, editAnyFinding, challenge.TeamID); err != nil {
				return err
			}
		}
		if current.Status != model.FindingOpen {
			return ErrFindingNotOpen
		}
		if edit.Version != current.Version {
			return ErrVersionConflict
		}
		finding = current
		setIfGiven(&finding.Title, edit.Title)
		setIfGiven(&finding.Body, edit.Body)
		if edit.BasedOn != nil {
			finding.BasedOn = edit.BasedOn
		}
		if err := validateFinding(&finding); err != nil {
			return err
		}
		if finding.Title == current.Title && finding.Body == current.Body &&
			slices.Equal(finding.BasedOn, current.BasedOn) {
			return nil
		}

		if err := tx.AddFindingRevision(challengeID, number, actor.author(), tx.Now()); err != nil {
			return err
		}
		finding.Version++
		if err := tx.UpdateFinding(challengeID, finding); err != nil {
			return err
		}
		if err := tx.RestartClaim(challenge.ID, actor.author()); err != nil {
			return err
		}
		if err := recordFinding(tx, actor, challenge, model.EventFindingEdited, number); err != nil {
			return err
		}
		finding, err = tx.Finding(challengeID, number)
		return err
	})
	return finding, err
}

// FindingRevisions returns the content that each edit replaced, oldest first.
func (s *Service) FindingRevisions(
	ctx context.Context, actor Actor, challengeID string, number int64,
) (revisions []model.FindingRevision, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, _, err := findingOf(tx, actor, viewTeam, challengeID, number); err != nil {
			return err
		}
		revisions, err = tx.FindingRevisions(challengeID, number)
		return err
	})
	return revisions, err
}

func recordFinding(
	tx *store.Tx, actor Actor, challenge model.Challenge, change model.EventType, number int64,
) error {
	return recordChallenge(tx, actor, challenge, change, model.EventData{"finding": number})
}

// authorizeFindings returns the challenge with its findings, without their bodies and comments.
func authorizeFindings(tx *store.Tx, actor Actor, act action, challengeID string) (model.Challenge, error) {
	challenge, err := authorizeChallenge(tx, actor, act, challengeID)
	if err != nil {
		return challenge, err
	}
	challenge.Findings, err = tx.FindingsWithoutBodies(challengeID)
	return challenge, err
}

func findingOf(
	tx *store.Tx, actor Actor, act action, challengeID string, number int64,
) (challenge model.Challenge, finding model.Finding, err error) {
	challenge, err = authorizeFindings(tx, actor, act, challengeID)
	if err != nil {
		return challenge, finding, err
	}
	finding, err = tx.Finding(challengeID, number)
	return challenge, finding, err
}

// hasFinding relies on findings being numbered from 1 and never deleted.
func hasFinding(challenge model.Challenge, number int64) bool {
	return number >= 1 && number <= int64(len(challenge.Findings))
}

func validateFinding(f *model.Finding) (err error) {
	if f.Title, err = trimName(f.Title, maxFindingTitleCharacters, ErrInvalidFindingTitle); err != nil {
		return err
	}
	if len(f.Body) > maxMarkdownBytes {
		return ErrInvalidFindingBody
	}
	f.BasedOn, err = sortBasedOn(f.BasedOn, f.Number-1)
	return err
}

// sortBasedOn takes the last finding that the numbers may name.
func sortBasedOn(numbers []int64, last int64) ([]int64, error) {
	numbers = slices.Compact(slices.Sorted(slices.Values(numbers)))
	if numbers == nil {
		return []int64{}, nil
	}
	if len(numbers) > maxBasedOn || numbers[0] < 1 || numbers[len(numbers)-1] > last {
		return nil, ErrInvalidBasedOn
	}
	return numbers, nil
}
