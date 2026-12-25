package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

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
	// No writer waits while the Markdown is parsed. insertComment refuses a longer text.
	names := mentionedNames(text[:min(len(text), maxCommentBytes)])
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeFindings(tx, actor, editChallenges, challengeID)
		if err != nil {
			return err
		}
		content := []any{"add comment", challengeID, finding, text}
		id, err := createOnce(tx, actor, content, func() (string, error) {
			return insertComment(tx, actor, challenge, finding, text, names)
		})
		if err != nil {
			return err
		}
		comment, err = tx.Comment(id)
		return err
	})
	return comment, err
}

func insertComment(
	tx *store.Tx, actor Actor, challenge model.Challenge, finding *int64, text string, names []string,
) (id string, err error) {
	if finding != nil && !hasFinding(challenge, *finding) {
		return "", ErrFindingNotFound
	}
	if len(text) > maxCommentBytes || !strings.ContainsFunc(text, isVisible) {
		return "", ErrInvalidComment
	}
	count, err := tx.CountComments(challenge.ID)
	if err != nil {
		return "", err
	}
	if count == maxCommentsOfChallenge {
		return "", ErrTooManyComments
	}
	mentioned, err := mentionedMembers(tx, challenge.TeamID, names)
	if err != nil {
		return "", err
	}

	comment := model.Comment{Finding: finding, Text: text, Mentioned: mentioned, Actor: actor.author(), At: tx.Now()}
	if id, err = tx.CreateComment(challenge.ID, comment); err != nil {
		return "", err
	}
	data := model.EventData{"comment": id}
	if finding != nil {
		data["finding"] = *finding
	}
	if len(mentioned) > 0 {
		data["mentioned"] = mentioned
	}
	if err := tx.RestartClaim(challenge.ID, actor.author()); err != nil {
		return "", err
	}
	return id, recordChallenge(tx, actor, challenge, model.EventCommented, data)
}
