package service

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/ctftime"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// OpenCTFtimeLogo shows the logo of an event that the server has listed or read, to who can add competitions.
func (s *Service) OpenCTFtimeLogo(
	ctx context.Context, actor Actor, teamID string, number int64,
) (AttachmentContent, error) {
	err := s.store.Read(ctx, func(tx *store.Tx) error {
		return authorizeInTeam(tx, actor, editCompetitions, teamID)
	})
	if err != nil {
		return AttachmentContent{}, err
	}
	picture, err := s.ctftimeLogo(ctx, number)
	if errors.Is(err, ctftime.ErrNoLogo) {
		return AttachmentContent{}, ErrNotFound
	}
	if err != nil {
		return AttachmentContent{}, err
	}
	image, err := readImage(bytes.NewReader(picture), int64(len(picture)))
	if err != nil {
		return AttachmentContent{}, fmt.Errorf("read logo of CTFtime event %d, %w", number, err)
	}
	// The cache keeps only what checkLogo let through.
	return AttachmentContent{
		Name: "logo." + string(image.Format), Hash: blob.Hash(sha256.Sum256(picture)).String(),
		Content: nopCloser{bytes.NewReader(picture)},
		Image:   &model.AttachmentImage{Format: image.Format, Width: image.Width, Height: image.Height},
	}, nil
}

// SetCompetitionLogoFromCTFtime gives the competition the logo of the event, as an upload of it would.
func (s *Service) SetCompetitionLogoFromCTFtime(
	ctx context.Context, actor Actor, competitionID string, number int64,
) (competition model.Competition, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		_, err := authorizeCompetition(tx, actor, editCompetitions, competitionID)
		return err
	})
	if err != nil {
		return competition, err
	}
	if !s.ctftime.Read(number) {
		if _, err := s.CTFtimeEvent(ctx, actor, fmt.Sprint(number)); err != nil {
			return competition, err
		}
	}
	picture, err := s.ctftimeLogo(ctx, number)
	if err != nil {
		return competition, err
	}
	return s.SetCompetitionLogo(ctx, actor, competitionID, bytes.NewReader(picture))
}

func (s *Service) ctftimeLogo(ctx context.Context, number int64) (picture []byte, err error) {
	err = s.whileRunning(ctx, func(ctx context.Context) error {
		picture, err = s.ctftime.Logo(ctx, number)
		return err
	})
	return picture, err
}

func checkLogo(picture []byte) error {
	if len(picture) > MaxLogoBytes {
		return ErrLogoTooLarge
	}
	image, err := readImage(bytes.NewReader(picture), int64(len(picture)))
	if err != nil {
		return err
	}
	if image == nil {
		return ErrInvalidLogo
	}
	return nil
}

type nopCloser struct{ io.ReadSeeker }

func (nopCloser) Close() error { return nil }
