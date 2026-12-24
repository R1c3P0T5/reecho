package service

import (
	"cmp"
	"context"
	"errors"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var (
	ErrAlreadyManagedByCTFd  = errors.New("CTFd already manages this challenge")
	ErrCTFdChallengeNotFound = errors.New("no sync has added a challenge with this CTFd ID to the competition")
	ErrCTFdDuplicateInUse    = errors.New(
		"someone has worked on the challenge that the sync added, and nothing is merged: keep that one and close or delete this one")
)

// LinkChallengeToCTFd makes CTFd the manager of a challenge of the team, in place of the challenge that a sync added
// for the same CTFd ID. That one is deleted, which is safe only while no person has changed it.
func (s *Service) LinkChallengeToCTFd(
	ctx context.Context, actor Actor, challengeID string, ctfdID int64,
) (linked model.Challenge, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, linkToCTFd, challengeID)
		if err != nil {
			return err
		}
		if challenge.ManagedBy == model.ManagedByCTFd {
			return ErrAlreadyManagedByCTFd
		}
		source, err := ctfdSource(tx, challenge.CompetitionID)
		if errors.Is(err, ErrCTFdSourceNotFound) {
			return ErrCTFdChallengeNotFound
		}
		if err != nil {
			return err
		}
		duplicate, err := tx.ChallengeOfCTFd(challenge.CompetitionID, ctfdID)
		if errors.Is(err, store.ErrNotFound) {
			return ErrCTFdChallengeNotFound
		}
		if err != nil {
			return err
		}
		if changedByUser, err := tx.HasEventsOfUsers(duplicate.ID); err != nil || changedByUser {
			return cmp.Or(err, ErrCTFdDuplicateInUse)
		}
		if err := tx.DeleteChallenge(duplicate.ID); err != nil {
			return err
		}
		if err := recordDeletedChallenge(tx, actor, duplicate); err != nil {
			return err
		}

		managed, err := linkChallenge(tx, actor, challenge, ctfdID, source.URL)
		if err != nil {
			return err
		}
		// Only the CTFd that the challenge left has the same hints under the same IDs.
		var known []model.Hint
		if sameCTFd(challenge.PreviousCTFdURL, source.URL) {
			known = challenge.Hints
		}
		if _, err := saveManagedChallenge(tx, actor, managed, withSyncedFields(managed, duplicate, known)); err != nil {
			return err
		}
		if err := tx.RestartClaim(challengeID, actor.author()); err != nil {
			return err
		}
		if duplicate.SolvedOnCTFd && !managed.SolvedOnCTFd && managed.State != model.StateSolved {
			if err := moveToSolved(tx, managed); err != nil {
				return err
			}
		}
		linked, err = tx.Challenge(challengeID)
		return err
	})
	return linked, err
}

// withSyncedFields returns the challenge with what the last sync read into the other one.
func withSyncedFields(challenge, synced model.Challenge, known []model.Hint) model.Challenge {
	challenge.Name, challenge.Category, challenge.Points = synced.Name, synced.Category, synced.Points
	challenge.Description, challenge.Connection = synced.Description, synced.Connection
	challenge.Hints, challenge.Files = withStoredHintContent(synced.Hints, known), synced.Files
	challenge.Locked, challenge.SolvedOnCTFd = synced.Locked, synced.SolvedOnCTFd
	challenge.MissingOnCTFdSince = synced.MissingOnCTFdSince
	return challenge
}

// withStoredHintContent fills in the content that an account with the unlock read before, as a sync does.
func withStoredHintContent(hints, known []model.Hint) []model.Hint {
	contents := map[int64]*string{}
	for _, hint := range known {
		contents[hint.ID] = hint.Content
	}
	filled := []model.Hint{}
	for _, hint := range hints {
		if hint.Content == nil {
			hint.Content = contents[hint.ID]
		}
		filled = append(filled, hint)
	}
	return filled
}

// nameConflicts returns the challenges of the team that share their name with challenges from CTFd.
func nameConflicts(challenges []model.BoardChallenge) []model.CTFdNameConflict {
	ctfdIDs := map[string][]int64{}
	for _, challenge := range challenges {
		if key := nameKey(challenge.Name); challenge.CTFdID != nil && key != lockedName {
			ctfdIDs[key] = append(ctfdIDs[key], *challenge.CTFdID)
		}
	}
	conflicts := []model.CTFdNameConflict{}
	for _, challenge := range challenges {
		sameName := ctfdIDs[nameKey(challenge.Name)]
		if challenge.CTFdID != nil || challenge.State == model.StateClosed || len(sameName) == 0 {
			continue
		}
		conflicts = append(conflicts, model.CTFdNameConflict{ChallengeID: challenge.ID, Name: challenge.Name, CTFdIDs: sameName})
	}
	return conflicts
}
