package service

import (
	"context"
	"errors"
	"slices"
	"time"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// OpenChallengePicture reaches content only through a picture of a challenge of the team of the actor.
func (s *Service) OpenChallengePicture(
	ctx context.Context, actor Actor, challengeID, sha256 string,
) (content AttachmentContent, err error) {
	var picture model.ChallengePicture
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		pictures, err := tx.Pictures(challengeID)
		if err != nil {
			return err
		}
		i := slices.IndexFunc(pictures, func(p model.ChallengePicture) bool { return p.SHA256 == sha256 })
		if i < 0 {
			return ErrNotFound
		}
		picture = pictures[i]
		return nil
	})
	if err != nil {
		return AttachmentContent{}, err
	}
	hash, ok := blob.ParseHash(picture.SHA256)
	if !ok {
		return AttachmentContent{}, errors.New("the stored hash of a picture is not one")
	}
	file, err := s.files.Open(hash)
	if err != nil {
		return AttachmentContent{}, err
	}
	return AttachmentContent{
		Name: "picture." + string(picture.Format), Hash: picture.SHA256, At: time.Time{}, Content: file,
		Image: &model.AttachmentImage{Format: picture.Format, Width: picture.Width, Height: picture.Height},
	}, nil
}
