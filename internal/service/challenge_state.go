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

		since := challenge.StateSince
		if to != from {
			since = tx.Now()
		}
		if err := tx.SetChallengeState(challengeID, to, since, note); err != nil {
			return err
		}
		if err := tx.RestartClaim(challengeID, actor.author()); err != nil {
			return err
		}
		if isFinished(to) {
			if err := tx.EndClaims(challengeID, model.ClaimEndReason(to)); err != nil {
				return err
			}
		}
		moved := model.EventData{"from": from, "to": to, "note": note}
		if err := recordChallenge(tx, actor, challenge, model.EventChallengeMoved, moved); err != nil {
			return err
		}
		challenge, err = tx.Challenge(challengeID)
		return err
	})
	return challenge, err
}
