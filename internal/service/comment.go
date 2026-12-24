package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	maxCommentBytes        = 16 * 1024
	maxCommentsOfChallenge = 2000
)

var (
	ErrInvalidComment = fmt.Errorf(
		"the comment must have a visible character and at most %d bytes", maxCommentBytes)
	ErrTooManyComments = fmt.Errorf(
		"a challenge and its findings can have at most %d comments", maxCommentsOfChallenge)
	ErrFindingNotFound = errors.New("the challenge has no finding with this number")
)

// AddComment adds to the discussion of the finding, or of the challenge when the finding is nil.
func (s *Service) AddComment(
	ctx context.Context, actor Actor, challengeID string, finding *int64, text string,
) (comment model.Comment, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeFindings(tx, actor, editChallenges, challengeID)
		if err != nil {
			return err
		}
		if finding != nil && !hasFinding(challenge, *finding) {
			return ErrFindingNotFound
		}
		if len(text) > maxCommentBytes || !strings.ContainsFunc(text, isVisible) {
			return ErrInvalidComment
		}
		count, err := tx.CountComments(challengeID)
		if err != nil {
			return err
		}
		if count == maxCommentsOfChallenge {
			return ErrTooManyComments
		}

		comment = model.Comment{Finding: finding, Text: text, At: tx.Now().UTC().Truncate(time.Second)}
		comment.Actor.User = model.UserIdentity{ID: actor.user.ID, Name: actor.user.Name}
		if comment.ID, err = tx.CreateComment(challengeID, comment); err != nil {
			return err
		}
		data := model.EventData{"comment": comment.ID}
		if finding != nil {
			data["finding"] = *finding
		}
		if err := tx.RestartClaim(challengeID, actor.user.ID); err != nil {
			return err
		}
		return recordChallenge(tx, actor, challenge, model.EventCommented, data)
	})
	return comment, err
}
