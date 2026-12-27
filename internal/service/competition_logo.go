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

const MaxLogoBytes = 2 << 20

var (
	ErrLogoTooLarge = fmt.Errorf("a logo can have at most %d MiB", MaxLogoBytes>>20)
	ErrInvalidLogo  = errors.New(
		"the logo must be a PNG, JPEG or GIF of at most 40 megapixels and 16384 pixels on a side that is not animated")
)

// SetCompetitionLogo gives the competition the picture as its logo. It checks the actor before it reads anything.
func (s *Service) SetCompetitionLogo(
	ctx context.Context, actor Actor, competitionID string, picture io.Reader,
) (competition model.Competition, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		_, err := authorizeCompetition(tx, actor, editCompetitions, competitionID)
		return err
	})
	if err != nil {
		return competition, err
	}
	if !s.uploads.acquire(actor.user.ID, maxUploadsOfUser) {
		return competition, ErrTooManyUploads
	}
	defer s.uploads.release(actor.user.ID)
	content, err := s.files.Receive(picture, MaxLogoBytes)
	if errors.Is(err, blob.ErrTooLarge) {
		return competition, ErrLogoTooLarge
	}
	if err != nil {
		return competition, fmt.Errorf("receive logo, %w", err)
	}
	defer content.Discard()
	image, err := readUploadedImage(content)
	if err != nil {
		return competition, fmt.Errorf("read logo, %w", err)
	}
	if image == nil {
		return competition, ErrInvalidLogo
	}

	hash := content.Hash.String()
	// Access can end while the upload runs.
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err = authorizeCompetition(tx, actor, editCompetitions, competitionID)
		if err != nil || competition.Logo != nil && *competition.Logo == hash {
			return err
		}
		storage, err := s.teamStorage(tx, competition.TeamID)
		if err != nil {
			return err
		}
		if err := storage.admitContent(tx, hash, content.Size); err != nil {
			return err
		}
		// In place before the row, as for an attachment.
		if err := content.Commit(); err != nil {
			return fmt.Errorf("commit logo, %w", err)
		}
		if err := tx.SetCompetitionLogo(competitionID, &hash, &content.Size); err != nil {
			return err
		}
		if err := tx.SaveContentImage(hash, image); err != nil {
			return err
		}
		competition.Logo = &hash
		return recordCompetition(tx, actor, competition, model.EventData{"change": "logo_set"})
	})
	if err != nil && content.Committed() {
		s.removeUnusedContent(ctx, []string{hash})
	}
	return competition, err
}

// RemoveCompetitionLogo does nothing for a competition without a logo.
func (s *Service) RemoveCompetitionLogo(ctx context.Context, actor Actor, competitionID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, editCompetitions, competitionID)
		if err != nil || competition.Logo == nil {
			return err
		}
		if err := tx.SetCompetitionLogo(competitionID, nil, nil); err != nil {
			return err
		}
		return recordCompetition(tx, actor, competition, model.EventData{"change": "logo_removed"})
	})
}

// OpenCompetitionLogo reaches content only through the logo of a competition of the team of the actor.
func (s *Service) OpenCompetitionLogo(
	ctx context.Context, actor Actor, competitionID, sha256 string,
) (content AttachmentContent, err error) {
	var image *model.AttachmentImage
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeCompetition(tx, actor, viewTeam, competitionID); err != nil {
			return err
		}
		logo, err := tx.CompetitionLogoImage(competitionID, sha256)
		image = &model.AttachmentImage{Format: logo.Format, Width: logo.Width, Height: logo.Height}
		return err
	})
	if err != nil {
		return AttachmentContent{}, err
	}
	hash, ok := blob.ParseHash(sha256)
	if !ok {
		return AttachmentContent{}, errors.New("the stored hash of a logo is not one")
	}
	file, err := s.files.Open(hash)
	if errors.Is(err, fs.ErrNotExist) {
		// The logo was replaced after the read above, unless the directory lost a file.
		log.Warn("competition_logo", "logo of competition %s has no content", competitionID)
		return AttachmentContent{}, ErrNotFound
	}
	if err != nil {
		return AttachmentContent{}, fmt.Errorf("open logo of competition %s, %w", competitionID, err)
	}
	return AttachmentContent{
		Name: "logo." + string(image.Format), Hash: sha256, At: time.Time{}, Content: file, Image: image,
	}, nil
}
