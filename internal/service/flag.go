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
	maxFlagNoteCharacters          = 500
)

var (
	ErrInvalidFlag = fmt.Errorf(
		"the flag must have 1 to %d characters, a visible one among them, and no line breaks or control characters",
		maxFlagCharacters)
	ErrFlagLimitReached = fmt.Errorf(
		"a challenge can have at most %d unsubmitted flags, and %d in all", maxUnsubmittedFlagsOfChallenge, maxFlagsOfChallenge)
	ErrInvalidFlagStatus = errors.New("a flag moves from unsubmitted to accepted or rejected, or from one of these back to unsubmitted")
	ErrInvalidFlagNote   = fmt.Errorf(
		"the note must have at most %d characters and no line breaks or control characters", maxFlagNoteCharacters)
	ErrFlagChanged = errors.New("the flag no longer has the status it was judged from")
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
			saved.FlagFormat = competition.FlagFormat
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

// JudgeFlag changes nothing when the same person repeats the last judgment.
func (s *Service) JudgeFlag(
	ctx context.Context, actor Actor, flagID string, from, to model.FlagStatus, note string,
) (flag model.Flag, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, current, err := authorizeFlag(tx, actor, judgeFlag, flagID)
		if err != nil {
			return err
		}
		note, err := trimLine(note, maxFlagNoteCharacters, ErrInvalidFlagNote)
		if err != nil {
			return err
		}
		if !isFlagTransition(from, to) {
			return ErrInvalidFlagStatus
		}
		last := current.Judgment
		if last != nil && current.Status == to && last.Note == note && last.Actor.Is(actor.author()) {
			flag = current
			return nil
		}
		if current.Status != from {
			return ErrFlagChanged
		}

		if err := tx.JudgeFlag(flagID, to, actor.author().User, tx.Now(), note); err != nil {
			return err
		}
		if err := tx.RestartClaim(challenge.ID, actor.author()); err != nil {
			return err
		}
		judged := model.EventData{"flag": flagID, "from": from, "to": to}
		if err := recordChallenge(tx, actor, challenge, model.EventFlagJudged, judged); err != nil {
			return err
		}
		flags, err := tx.Flags(challenge.ID)
		if err != nil {
			return err
		}
		if state := stateAfterJudgment(challenge, from, to, flags); state != challenge.State {
			if err := changeState(tx, actor, challenge, state, ""); err != nil {
				return err
			}
		}
		flag, err = tx.Flag(flagID)
		return err
	})
	return flag, err
}

func isFlagTransition(from, to model.FlagStatus) bool {
	isVerdict := func(status model.FlagStatus) bool {
		return status == model.FlagAccepted || status == model.FlagRejected
	}
	return from == model.FlagUnsubmitted && isVerdict(to) || isVerdict(from) && to == model.FlagUnsubmitted
}

// stateAfterJudgment takes the flags of the challenge with the judged one in its new status.
func stateAfterJudgment(
	challenge model.Challenge, from, to model.FlagStatus, flags []model.Flag,
) model.ChallengeState {
	state := challenge.State
	hasFlag := func(status model.FlagStatus) bool {
		return slices.ContainsFunc(flags, func(f model.Flag) bool { return f.Status == status })
	}
	switch {
	case to == model.FlagAccepted:
		return model.StateSolved
	case to == model.FlagRejected && state == model.StateReview && !hasFlag(model.FlagUnsubmitted):
		return model.StateOpen
	case to == model.FlagRejected || state == model.StateClosed || hasFlag(model.FlagAccepted):
		return state
	case state == model.StateSolved && (from == model.FlagRejected || challenge.SolvedOnCTFd):
		// Something other than this flag solved the challenge.
		return state
	}
	return model.StateReview
}

func authorizeFlag(
	tx *store.Tx, actor Actor, act action, flagID string,
) (challenge model.Challenge, flag model.Flag, err error) {
	flag, err = tx.Flag(flagID)
	if errors.Is(err, store.ErrNotFound) {
		return challenge, flag, authorize(actor, act, noRole)
	}
	if err != nil {
		return challenge, flag, err
	}
	challenge, err = authorizeChallenge(tx, actor, act, flag.ChallengeID)
	return challenge, flag, err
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
