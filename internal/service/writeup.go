package service

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrInvalidWriteup = fmt.Errorf(
	"the writeup must have a visible character and at most %d bytes", maxMarkdownBytes)

// Writeup returns the version of the writeup with the number, or the current one for 0.
func (s *Service) Writeup(
	ctx context.Context, actor Actor, challengeID string, version int64,
) (writeup model.Writeup, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		if version == 0 {
			writeup, err = currentWriteup(tx, challengeID)
		} else {
			writeup, err = tx.Writeup(challengeID, version)
		}
		return err
	})
	return writeup, err
}

// WriteupVersions returns the versions before the given one, newest first, or the newest when before is 0.
func (s *Service) WriteupVersions(
	ctx context.Context, actor Actor, challengeID string, before int64, limit int,
) (versions []model.WriteupVersion, more bool, err error) {
	if before == 0 {
		before = math.MaxInt64
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		found, err := tx.WriteupVersionsBefore(challengeID, before, limit+1)
		versions, more = cutPage(found, limit)
		return err
	})
	return versions, more, err
}

// SaveWriteup replaces the text of the version, which is 0 for the first write. A challenge in any state takes it.
// The current text changes nothing, whatever the version, so that a retry succeeds.
func (s *Service) SaveWriteup(
	ctx context.Context, actor Actor, challengeID string, version int64, text string,
) (writeup model.Writeup, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, editChallenges, challengeID)
		if err != nil {
			return err
		}
		if len(text) > maxMarkdownBytes || !strings.ContainsFunc(text, isVisible) {
			return ErrInvalidWriteup
		}
		current, err := currentWriteup(tx, challengeID)
		if err != nil {
			return err
		}
		if text == current.Text {
			writeup = current
			return nil
		}
		if version != current.Version {
			return ErrVersionConflict
		}

		next := current.Version + 1
		if err := tx.AddWriteupVersion(challengeID, next, text, actor.author(), tx.Now()); err != nil {
			return err
		}
		if err := tx.RestartClaim(challengeID, actor.author()); err != nil {
			return err
		}
		// Without the text, which can hold flags.
		data := model.EventData{"version": next}
		if err := recordChallenge(tx, actor, challenge, model.EventWriteupUpdated, data); err != nil {
			return err
		}
		// Complete means that a member has read the text, which they have not after a client changes it.
		if actor.author().Client != nil {
			if err := reopenWriteup(tx, actor, challenge); err != nil {
				return err
			}
		}
		writeup, err = tx.Writeup(challengeID, next)
		return err
	})
	return writeup, err
}

// currentWriteup has version 0 when nobody has written one.
func currentWriteup(tx *store.Tx, challengeID string) (model.Writeup, error) {
	writeup, err := tx.Writeup(challengeID, 0)
	if errors.Is(err, store.ErrNotFound) {
		return model.Writeup{}, nil
	}
	return writeup, err
}
