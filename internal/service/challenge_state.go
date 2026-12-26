package service

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const maxStateNoteCharacters = 200

var (
	ErrInvalidStateNote = fmt.Errorf(
		"the note must have at most %d characters and no line breaks or control characters", maxStateNoteCharacters)
	ErrStateNoteRequired = errors.New("closing a challenge needs a note with the reason")
	ErrStateChanged      = errors.New("the challenge is no longer in the state it was moved from")
	ErrOthersWorking     = errors.New("others work on the challenge: release your own claim, or ask them or a captain")
)

// MoveChallenge replaces the state note and changes nothing when repeated, except that a move to doing claims the work.
// A move to open releases the claims of the actor, or all claims for a captain.
func (s *Service) MoveChallenge(
	ctx context.Context, actor Actor, challengeID string, from, to model.ChallengeState, note string,
) (challenge model.Challenge, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err = authorizeChallenge(tx, actor, editChallenges, challengeID)
		if err != nil {
			return err
		}
		if isFinished(challenge.State) || isFinished(to) {
			if err := authorizeInTeam(tx, actor, finishChallenge, challenge.TeamID); err != nil {
				return err
			}
		}
		note, err := trimLine(note, maxStateNoteCharacters, ErrInvalidStateNote)
		if err != nil {
			return err
		}
		if to == model.StateClosed && note == "" {
			return ErrStateNoteRequired
		}
		unchanged := challenge.State == to && challenge.StateNote == note
		if !unchanged {
			if !matchesFrom(challenge.State, from, to) {
				return ErrStateChanged
			}
			if err := moveState(tx, actor, challenge, to, note); err != nil {
				return err
			}
		}
		if to == model.StateDoing {
			if _, _, err := claimChallenge(tx, actor, challenge, nil, nil, nil); err != nil {
				return err
			}
		}
		challenge, err = tx.Challenge(challengeID)
		return err
	})
	return challenge, err
}

// matchesFrom treats open and doing as one, because the clock and the work of the actor change one into the other.
// Not for open to open on a doing challenge, which would release claims that the actor has not seen.
func matchesFrom(state, from, to model.ChallengeState) bool {
	isOpenOrDoing := func(s model.ChallengeState) bool { return s == model.StateOpen || s == model.StateDoing }
	releasesUnseen := to == model.StateOpen && state == model.StateDoing
	return state == from || isOpenOrDoing(state) && isOpenOrDoing(from) && !releasesUnseen
}

func moveState(tx *store.Tx, actor Actor, challenge model.Challenge, to model.ChallengeState, note string) error {
	var err error
	switch {
	case to == model.StateOpen:
		err = releaseForMove(tx, actor, challenge)
	case to != model.StateDoing:
		err = tx.RestartClaim(challenge.ID, actor.author())
	}
	if err != nil {
		return err
	}
	return changeState(tx, actor, challenge, to, note)
}

// releaseForMove ends every active claim, because one that stays would keep the challenge in doing.
func releaseForMove(tx *store.Tx, actor Actor, challenge model.Challenge) error {
	active := slices.DeleteFunc(slices.Clone(challenge.Claims), func(c model.Claim) bool { return c.EndedAt != nil })
	if slices.ContainsFunc(active, func(c model.Claim) bool { return !actor.owns(c.Actor) }) {
		err := authorizeInTeam(tx, actor, releaseAnyClaim, challenge.TeamID)
		if errors.Is(err, ErrForbidden) {
			return ErrOthersWorking
		}
		if err != nil {
			return err
		}
	}
	for _, claim := range active {
		if err := tx.EndClaim(claim.ID, tx.Now(), model.ClaimReleased); err != nil {
			return err
		}
		if err := recordClaim(tx, actor, claim, model.EventClaimReleased); err != nil {
			return err
		}
	}
	return nil
}

// changeState replaces the state note, and ends the claims on a challenge that becomes solved or closed.
// The event names the members that a new note mentions.
func changeState(tx *store.Tx, actor Actor, challenge model.Challenge, to model.ChallengeState, note string) error {
	data := model.EventData{"from": challenge.State, "to": to, "note": note}
	if note != challenge.StateNote {
		mentioned, err := mentionedMembers(tx, challenge.TeamID, mentionedNames(note))
		if err != nil {
			return err
		}
		if len(mentioned) > 0 {
			data["mentioned"] = mentioned
		}
	}
	since := challenge.StateSince
	if to != challenge.State {
		since = tx.Now()
	}
	stored := to
	if to == model.StateDoing {
		stored = model.StateOpen
	}
	if err := tx.SetChallengeState(challenge.ID, stored, since, note); err != nil {
		return err
	}
	if isFinished(to) {
		if err := tx.EndClaims(challenge.ID, model.ClaimEndReason(to)); err != nil {
			return err
		}
	}
	return recordChallenge(tx, actor, challenge, model.EventChallengeMoved, data)
}
