package service

import (
	"context"
	"errors"
	"fmt"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const maxStateNoteCharacters = 200

var (
	ErrInvalidStateNote = fmt.Errorf(
		"the note must have at most %d characters and no line breaks or control characters", maxStateNoteCharacters)
	ErrStateNoteRequired = errors.New("closing a challenge needs a note with the reason")
	ErrStateChanged      = errors.New("the challenge is no longer in the state it was moved from")
)

// MoveChallenge replaces the state note, ends the claims on a solved or closed challenge, and changes nothing when repeated.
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
		if challenge.State == to && challenge.StateNote == note {
			challenge, err = tx.Challenge(challengeID)
			return err
		}
		if challenge.State != from {
			return ErrStateChanged
		}

		if err := tx.RestartClaim(challengeID, actor.author()); err != nil {
			return err
		}
		if err := changeState(tx, actor, challenge, to, note); err != nil {
			return err
		}
		challenge, err = tx.Challenge(challengeID)
		return err
	})
	return challenge, err
}

// changeState replaces the state note, and ends the claims on a challenge that becomes solved or closed.
func changeState(tx *store.Tx, actor Actor, challenge model.Challenge, to model.ChallengeState, note string) error {
	since := challenge.StateSince
	if to != challenge.State {
		since = tx.Now()
	}
	if err := tx.SetChallengeState(challenge.ID, to, since, note); err != nil {
		return err
	}
	if isFinished(to) {
		if err := tx.EndClaims(challenge.ID, model.ClaimEndReason(to)); err != nil {
			return err
		}
	}
	return recordChallenge(tx, actor, challenge, model.EventChallengeMoved,
		model.EventData{"from": challenge.State, "to": to, "note": note})
}
