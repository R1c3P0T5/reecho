package service

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"time"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	MaxPictureBytes = 2 << 20
	// A list shows many pictures at once, and a browser decodes each of them whole.
	maxPictureSide = 1024
)

var (
	ErrPictureTooLarge = fmt.Errorf("a profile picture can have at most %d MiB", MaxPictureBytes>>20)
	ErrInvalidPicture  = fmt.Errorf(
		"the profile picture must be a PNG, JPEG or GIF of at most %d pixels on a side that is not animated",
		maxPictureSide)
)

// SetPicture gives the actor the picture. It counts towards no team.
func (s *Service) SetPicture(ctx context.Context, actor Actor, picture io.Reader) (account model.Account, err error) {
	if err := authorize(actor, changeOwnProfile, noRole); err != nil {
		return account, err
	}
	if !s.uploads.acquire(actor.user.ID, maxUploadsOfUser) {
		return account, ErrTooManyUploads
	}
	defer s.uploads.release(actor.user.ID)
	content, err := s.files.Receive(picture, MaxPictureBytes)
	if errors.Is(err, blob.ErrTooLarge) {
		return account, ErrPictureTooLarge
	}
	if err != nil {
		return account, fmt.Errorf("receive profile picture, %w", err)
	}
	defer content.Discard()
	image, err := readUploadedImage(content)
	if err != nil {
		return account, fmt.Errorf("read profile picture, %w", err)
	}
	if image == nil || image.Width > maxPictureSide || image.Height > maxPictureSide {
		return account, ErrInvalidPicture
	}

	hash := content.Hash.String()
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		former, err := tx.Picture(actor.user.ID)
		if err != nil {
			return err
		}
		if former == nil || *former != hash {
			// In place before the row, as for an attachment.
			if err := content.Commit(); err != nil {
				return fmt.Errorf("commit profile picture, %w", err)
			}
			if err := tx.SetPicture(actor.user.ID, &hash, &content.Size); err != nil {
				return err
			}
			if err := tx.SaveContentImage(hash, image); err != nil {
				return err
			}
			if err := recordPicture(tx, actor, "set"); err != nil {
				return err
			}
		}
		account, err = accountOf(tx, actor.user)
		return err
	})
	if err != nil && content.Committed() {
		s.removeUnusedContent(ctx, []string{hash})
	}
	return account, err
}

// RemovePicture does nothing for a user without a picture.
func (s *Service) RemovePicture(ctx context.Context, actor Actor) error {
	if err := authorize(actor, changeOwnProfile, noRole); err != nil {
		return err
	}
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		former, err := tx.Picture(actor.user.ID)
		if err != nil || former == nil {
			return err
		}
		if err := tx.SetPicture(actor.user.ID, nil, nil); err != nil {
			return err
		}
		return recordPicture(tx, actor, "removed")
	})
}

func recordPicture(tx *store.Tx, actor Actor, change string) error {
	return recordSystem(tx, actor, model.SystemEvent{
		Type: model.EventProfileChanged, Subject: identity(actor.user), Data: model.EventData{"picture": change},
	})
}

// OpenPicture reaches content only through the picture of a user whom the actor can see.
func (s *Service) OpenPicture(ctx context.Context, actor Actor, userID, sha256 string) (AttachmentContent, error) {
	var image *model.AttachmentImage
	err := s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizePicture(tx, actor, userID); err != nil {
			return err
		}
		picture, err := tx.PictureImage(userID, sha256)
		image = &model.AttachmentImage{Format: picture.Format, Width: picture.Width, Height: picture.Height}
		return err
	})
	if err != nil {
		return AttachmentContent{}, err
	}
	hash, ok := blob.ParseHash(sha256)
	if !ok {
		return AttachmentContent{}, errors.New("the stored hash of a profile picture is not one")
	}
	file, err := s.files.Open(hash)
	if errors.Is(err, fs.ErrNotExist) {
		// The picture was replaced after the read above, unless the directory lost a file.
		log.Warn("profile_picture", "picture of user %s has no content", userID)
		return AttachmentContent{}, ErrNotFound
	}
	if err != nil {
		return AttachmentContent{}, fmt.Errorf("open profile picture of user %s, %w", userID, err)
	}
	return AttachmentContent{
		Name: "picture." + string(image.Format), Hash: sha256, At: time.Time{}, Content: file, Image: image,
	}, nil
}

// authorizePicture lets the actor see the picture of themselves and of a member of a team that they reach.
// An administrator sees every account. A client reaches the team of its token alone.
func authorizePicture(tx *store.Tx, actor Actor, userID string) error {
	if err := authorize(actor, viewPicture, noRole); err != nil {
		return err
	}
	if actor.apiToken == nil && (actor.user.ID == userID || actor.user.IsAdmin) {
		return nil
	}
	teams, err := tx.Memberships(userID)
	if err != nil {
		return err
	}
	for _, team := range teams {
		if _, err := roleInTeam(tx, actor, team.TeamID); !errors.Is(err, store.ErrNotFound) {
			return err
		}
	}
	return ErrNotFound
}
