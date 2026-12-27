package service

import (
	"bytes"
	"errors"
	"image"
	"image/color"
	"image/gif"
	"image/png"
	"os"
	"path/filepath"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func pictureOfWidth(t *testing.T, width int) string {
	t.Helper()
	var picture bytes.Buffer
	if err := png.Encode(&picture, image.NewGray(image.Rect(0, 0, width, 10))); err != nil {
		t.Fatal(err)
	}
	return picture.String()
}

func setLogo(t *testing.T, s *Service, actor Actor, competitionID, picture string) {
	t.Helper()
	competition, err := s.SetCompetitionLogo(t.Context(), actor, competitionID, bytes.NewReader([]byte(picture)))
	if err != nil || competition.Logo == nil {
		t.Fatalf("set logo gave %+v, %v", competition.Logo, err)
	}
}

func TestLogoContentStaysWhileSomethingHoldsIt(t *testing.T) {
	t.Parallel()
	s, dir := openServiceWithFiles(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	competitionID := challenge.CompetitionID
	wantFiles := func(when string, count int) {
		t.Helper()
		if err := s.CleanAttachmentDir(t.Context()); err != nil {
			t.Fatal(err)
		}
		if files := storedFiles(t, s, dir); len(files) != count {
			t.Errorf("%s the directory holds %q, want %d files", when, files, count)
		}
	}

	shared := pictureOfWidth(t, 1)
	setLogo(t, s, captain, competitionID, shared)
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "logo.png", shared)
	if err := s.RemoveCompetitionLogo(t.Context(), captain, competitionID); err != nil {
		t.Fatal(err)
	}
	wantFiles("after the removal of a logo that is also a file", 1)

	setLogo(t, s, captain, competitionID, pictureOfWidth(t, 2))
	setLogo(t, s, captain, competitionID, pictureOfWidth(t, 3))
	wantFiles("after a replacement", 2)

	setLogo(t, s, captain, competitionID, shared)
	if err := s.DeleteChallenge(t.Context(), captain, challenge.ID); err != nil {
		t.Fatal(err)
	}
	wantFiles("after the deletion of the challenge with the same content", 1)

	if err := s.DeleteCompetition(t.Context(), captain, competitionID); err != nil {
		t.Fatal(err)
	}
	wantFiles("while the competition can be restored", 1)
	setClock(deletionRetention)
	if err := s.purgeDeleted(t.Context()); err != nil {
		t.Fatal(err)
	}
	wantFiles("after the purge", 0)
}

func TestLogoWithoutContentIsNotFound(t *testing.T) {
	t.Parallel()
	s, dir := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	competitionID := createChallenge(t, s, captain, addTeam(t, s, captain)).CompetitionID
	competition, err := s.SetCompetitionLogo(
		t.Context(), captain, competitionID, bytes.NewReader([]byte(pictureOfWidth(t, 1))))
	if err != nil {
		t.Fatal(err)
	}
	// As after a replacement between the read of the row and the opening of the file.
	if err := os.Remove(filepath.Join(dir, *competition.Logo)); err != nil {
		t.Fatal(err)
	}
	_, err = s.OpenCompetitionLogo(t.Context(), captain, competitionID, *competition.Logo)
	if !errors.Is(err, ErrNotFound) {
		t.Errorf("a logo without content got %v, want %v", err, ErrNotFound)
	}
}

func TestLogoRefusesOtherContent(t *testing.T) {
	t.Parallel()
	s, dir := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	competitionID := createChallenge(t, s, captain, addTeam(t, s, captain)).CompetitionID

	frame := image.NewPaletted(image.Rect(0, 0, 2, 2), color.Palette{color.Black, color.White})
	var animated bytes.Buffer
	if err := gif.EncodeAll(&animated, &gif.GIF{Image: []*image.Paletted{frame, frame}, Delay: []int{1, 1}}); err != nil {
		t.Fatal(err)
	}
	for content, want := range map[string]error{
		"<svg xmlns=\"http://www.w3.org/2000/svg\"/>": ErrInvalidLogo,
		animated.String(): ErrInvalidLogo,
		pictureOfWidth(t, 1) + string(make([]byte, MaxLogoBytes)): ErrLogoTooLarge,
	} {
		_, err := s.SetCompetitionLogo(t.Context(), captain, competitionID, bytes.NewReader([]byte(content)))
		if !errors.Is(err, want) {
			t.Errorf("a logo of %d bytes got %v, want %v", len(content), err, want)
		}
	}
	if files := storedFiles(t, s, dir); len(files) != 0 {
		t.Errorf("the directory holds %q", files)
	}
}
