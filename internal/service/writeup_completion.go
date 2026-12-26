package service

import (
	"context"
	"errors"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrWriteupMissing = errors.New("there is no writeup to mark as complete")

// CompleteWriteup marks the version, which must be the current one, as complete. A marked writeup stays as it is.
func (s *Service) CompleteWriteup(
	ctx context.Context, actor Actor, challengeID string, version int64,
) (completion *model.WriteupCompletion, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, completeWriteup, challengeID)
		if err != nil {
			return err
		}
		current, err := currentWriteup(tx, challengeID)
		if err != nil {
			return err
		}
		if version != current.Version {
			return ErrVersionConflict
		}
		if current.Version == 0 {
			return ErrWriteupMissing
		}
		if current.Completed != nil {
			completion = current.Completed
			return nil
		}
		if err := tx.CompleteWriteup(challengeID, actor.user.ID, tx.Now()); err != nil {
			return err
		}
		data := model.EventData{"version": version}
		if err := recordChallenge(tx, actor, challenge, model.EventWriteupCompleted, data); err != nil {
			return err
		}
		marked, err := currentWriteup(tx, challengeID)
		completion = marked.Completed
		return err
	})
	return completion, err
}

// ReopenWriteup takes the mark off, if there is one.
func (s *Service) ReopenWriteup(ctx context.Context, actor Actor, challengeID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, completeWriteup, challengeID)
		if err != nil {
			return err
		}
		return reopenWriteup(tx, actor, challenge)
	})
}

func reopenWriteup(tx *store.Tx, actor Actor, challenge model.Challenge) error {
	err := tx.ReopenWriteup(challenge.ID)
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	return recordChallenge(tx, actor, challenge, model.EventWriteupReopened, model.EventData{})
}
