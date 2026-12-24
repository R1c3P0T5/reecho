package service

import (
	"context"
	"errors"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrNotAMember = errors.New("the user is not in the team")

func (s *Service) Assign(ctx context.Context, actor Actor, challengeID, userID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, manageAssignees, challengeID)
		if err != nil || slices.Contains(challenge.Assignees, userID) {
			return err
		}
		_, err = tx.MemberRole(challenge.TeamID, userID)
		if errors.Is(err, store.ErrNotFound) {
			return ErrNotAMember
		}
		if err != nil {
			return err
		}
		if err := tx.AddAssignee(challengeID, userID); err != nil {
			return err
		}
		return recordChallenge(tx, actor, challenge, model.EventAssigned, model.EventData{"user": userID})
	})
}

func (s *Service) Unassign(ctx context.Context, actor Actor, challengeID, userID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, manageAssignees, challengeID)
		if err != nil || !slices.Contains(challenge.Assignees, userID) {
			return err
		}
		if err := tx.RemoveAssignee(challengeID, userID); err != nil {
			return err
		}
		return recordChallenge(tx, actor, challenge, model.EventUnassigned, model.EventData{"user": userID})
	})
}

func unassignRemovedMember(tx *store.Tx, actor Actor, teamID, userID string) error {
	challenges, err := tx.AssignedChallenges(teamID, userID)
	if err != nil {
		return err
	}
	for _, challenge := range challenges {
		if err := tx.RemoveAssignee(challenge.ID, userID); err != nil {
			return err
		}
		err := recordChallenge(tx, actor, challenge, model.EventUnassigned, model.EventData{"user": userID})
		if err != nil {
			return err
		}
	}
	return nil
}
