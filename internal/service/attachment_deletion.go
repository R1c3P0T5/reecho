package service

import (
	"context"
	"errors"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// DeleteAttachment ends all access to the content of a file of the team, which can be restored.
// A member can delete a file whose every version they uploaded, and a captain any file of the team.
func (s *Service) DeleteAttachment(ctx context.Context, actor Actor, attachmentID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		attachment, challenge, err := authorizeFileDeletion(tx, actor, attachmentID)
		if err != nil {
			return err
		}
		if attachment.Deletion != nil {
			return ErrNotFound
		}
		writeup, err := currentWriteup(tx, challenge.ID)
		if err != nil {
			return err
		}
		if namesFile(writeup.Text, attachment.Name) {
			return ErrFileNamedByWriteup
		}
		if err := tx.DeleteAttachment(attachment.ID, actor.user.ID); err != nil {
			return err
		}
		if err := recordChallenge(tx, actor, challenge, model.EventAttachmentDeleted, model.EventData{
			"attachment": attachment.ID, "name": attachment.Name,
			"size": attachment.Current().Size, "versions": len(attachment.Versions),
		}); err != nil {
			return err
		}
		return tx.RestartClaim(challenge.ID, actor.author())
	})
}

// RestoreAttachment brings a deleted file back with all its versions. Those who can delete it can restore it.
func (s *Service) RestoreAttachment(
	ctx context.Context, actor Actor, attachmentID string,
) (restored model.Attachment, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		attachment, challenge, err := authorizeDeletedFile(tx, actor, attachmentID)
		if err != nil {
			return err
		}
		_, err = tx.AttachmentID(challenge.ID, attachment.Source, attachment.Name)
		if err == nil {
			return ErrFileNameTaken
		}
		if !errors.Is(err, store.ErrNotFound) {
			return err
		}
		if err := tx.RestoreAttachment(attachment.ID); err != nil {
			return err
		}
		if err := recordChallenge(tx, actor, challenge, model.EventAttachmentRestored, model.EventData{
			"attachment": attachment.ID, "name": attachment.Name,
		}); err != nil {
			return err
		}
		if err := tx.RestartClaim(challenge.ID, actor.author()); err != nil {
			return err
		}
		restored, err = tx.Attachment(attachment.ID)
		return err
	})
	return restored, err
}

// authorizeFileDeletion is for a file that is deleted or not.
func authorizeFileDeletion(
	tx *store.Tx, actor Actor, attachmentID string,
) (attachment model.Attachment, challenge model.Challenge, err error) {
	attachment, err = authorizeAttachment(tx, actor, attachmentID)
	if err != nil {
		return attachment, challenge, err
	}
	challenge, err = authorizeChallenge(tx, actor, deleteFile, attachment.ChallengeID)
	if err != nil {
		return attachment, challenge, err
	}
	if attachment.Source != model.SourceTeam {
		return attachment, challenge, ErrDeleteOrganizerFile
	}
	if uploadedAll(attachment, actor.user.ID) {
		return attachment, challenge, nil
	}
	role, err := roleInTeam(tx, actor, challenge.TeamID)
	if err == nil && role != model.RoleCaptain {
		err = ErrForbidden
	}
	return attachment, challenge, err
}

func uploadedAll(a model.Attachment, userID string) bool {
	// A deleted file lists no version.
	if a.Deletion != nil {
		return a.Deletion.UploaderID != nil && *a.Deletion.UploaderID == userID
	}
	return !slices.ContainsFunc(a.Versions, func(v model.AttachmentVersion) bool { return v.Actor.User.ID != userID })
}

// authorizeDeletedFile does not find a file whose time to be restored has passed.
func authorizeDeletedFile(
	tx *store.Tx, actor Actor, attachmentID string,
) (attachment model.Attachment, challenge model.Challenge, err error) {
	attachment, challenge, err = authorizeFileDeletion(tx, actor, attachmentID)
	if err == nil && (attachment.Deletion == nil || attachment.IsExpired(tx.Now())) {
		err = ErrNotFound
	}
	return attachment, challenge, err
}
