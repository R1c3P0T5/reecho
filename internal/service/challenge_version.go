package service

import (
	"context"
	"math"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// ChallengeRevision returns the version of the challenge with the number, or the current one for 0.
func (s *Service) ChallengeRevision(
	ctx context.Context, actor Actor, challengeID string, version int64,
) (revision model.ChallengeRevision, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		revision, err = tx.ChallengeRevision(challengeID, version)
		return err
	})
	return revision, err
}

// ChallengeVersions returns the versions before the given one, newest first, or the newest when before is 0.
func (s *Service) ChallengeVersions(
	ctx context.Context, actor Actor, challengeID string, before int64, limit int,
) (versions []model.ChallengeVersion, more bool, err error) {
	if before == 0 {
		before = math.MaxInt64
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		found, err := tx.ChallengeVersionsBefore(challengeID, before, limit+1)
		versions, more = cutPage(found, limit)
		return err
	})
	return versions, more, err
}
