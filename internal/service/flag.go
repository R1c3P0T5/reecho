package service

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	maxFlagCharacters              = 1000
	maxUnsubmittedFlagsOfChallenge = 100
	maxFlagsOfChallenge            = 1000
)

var (
	ErrInvalidFlag = fmt.Errorf(
		"the flag must have 1 to %d characters, a visible one among them, and no line breaks or control characters",
		maxFlagCharacters)
	ErrFlagLimitReached = fmt.Errorf(
		"a challenge can have at most %d unsubmitted flags, and %d in all", maxUnsubmittedFlagsOfChallenge, maxFlagsOfChallenge)
)

// SaveFlag uses the text and based_on of the draft. It returns the earlier flag when the challenge has the text already.
func (s *Service) SaveFlag(
	ctx context.Context, actor Actor, challengeID string, draft model.FlagWithText,
) (saved model.SavedFlag, created bool, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeFindings(tx, actor, editChallenges, challengeID)
		if err != nil {
			return err
		}
		if draft.Text, err = trimName(draft.Text, maxFlagCharacters, ErrInvalidFlag); err != nil {
			return err
		}
		competition, err := tx.Competition(challenge.CompetitionID)
		if err != nil {
			return err
		}
		if !matchesFlagFormat(draft.Text, competition.FlagFormat) {
			saved.Warning = new(model.FlagFormatMismatch)
		}
		earlier, err := tx.FlagByText(challengeID, draft.Text)
		if err != nil && !errors.Is(err, store.ErrNotFound) {
			return err
		}
		// Without the text, because the hash of a short flag can be guessed.
		content := []any{"save flag", challengeID, draft.BasedOn}
		id, err := createOnce(tx, actor, content, func() (string, error) {
			if earlier.ID != "" {
				return earlier.ID, nil
			}
			created = true
			return insertFlag(tx, actor, challenge, draft)
		})
		if err != nil {
			return err
		}
		if !created && id != earlier.ID {
			return ErrIdempotencyKeyReused
		}
		saved.Flag, err = tx.Flag(id)
		return err
	})
	return saved, created, err
}

func insertFlag(
	tx *store.Tx, actor Actor, challenge model.Challenge, draft model.FlagWithText,
) (id string, err error) {
	unsubmitted, total, err := tx.CountFlags(challenge.ID)
	if err != nil {
		return "", err
	}
	if unsubmitted >= maxUnsubmittedFlagsOfChallenge || total >= maxFlagsOfChallenge {
		return "", ErrFlagLimitReached
	}
	if draft.BasedOn, err = sortBasedOn(draft.BasedOn, int64(len(challenge.Findings))); err != nil {
		return "", err
	}
	draft.ChallengeID, draft.Status = challenge.ID, model.FlagUnsubmitted
	draft.Actor, draft.At = actor.author(), tx.Now()
	if id, err = tx.CreateFlag(draft); err != nil {
		return "", err
	}
	if err := tx.RestartClaim(challenge.ID, actor.author()); err != nil {
		return "", err
	}
	if err := recordChallenge(tx, actor, challenge, model.EventFlagAdded, model.EventData{"flag": id}); err != nil {
		return "", err
	}
	switch challenge.State {
	case model.StateOpen, model.StateDoing, model.StateStuck:
		if err := changeState(tx, actor, challenge, model.StateReview, ""); err != nil {
			return "", err
		}
	}
	return id, nil
}

// Flags returns the flags of the challenge with their text, oldest first.
func (s *Service) Flags(ctx context.Context, actor Actor, challengeID string) (flags []model.FlagWithText, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		flags, err = tx.FlagsWithText(challengeID)
		return err
	})
	return flags, err
}

// flagPrefix skips a quantified character class, such as \w{4}.
var flagPrefix = regexp.MustCompile(`(?:^|[^\\\pL\pN_-])([\pL\pN_-]+\{)`)

// matchesFlagFormat returns false only when the format, which is text for people, names prefixes such as EOF{ and the flag has none of them.
func matchesFlagFormat(text, format string) bool {
	prefixes := flagPrefix.FindAllStringSubmatch(format, -1)
	if len(prefixes) == 0 {
		return true
	}
	return strings.HasSuffix(text, "}") &&
		slices.ContainsFunc(prefixes, func(prefix []string) bool { return strings.HasPrefix(text, prefix[1]) })
}
