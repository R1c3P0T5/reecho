package service

import (
	"bytes"
	"errors"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func setPicture(t *testing.T, s *Service, actor Actor, picture string) {
	t.Helper()
	account, err := s.SetPicture(t.Context(), actor, bytes.NewReader([]byte(picture)))
	if err != nil || account.Picture == nil {
		t.Fatalf("set picture gave %+v, %v", account.Picture, err)
	}
}

func TestPictureContentStaysWhileSomethingHoldsIt(t *testing.T) {
	t.Parallel()
	s, dir := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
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
	setPicture(t, s, captain, shared)
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "face.png", shared)
	if err := s.RemovePicture(t.Context(), captain); err != nil {
		t.Fatal(err)
	}
	wantFiles("after the removal of a picture that is also a file", 1)
	setPicture(t, s, captain, pictureOfWidth(t, 2))
	setPicture(t, s, captain, pictureOfWidth(t, 3))
	wantFiles("after a replacement", 2)
	if err := s.DeleteChallenge(t.Context(), captain, challenge.ID); err != nil {
		t.Fatal(err)
	}
	wantFiles("after the deletion of the challenge", 1)
}

func TestPictureLimits(t *testing.T) {
	t.Parallel()
	s, _ := openServiceWithFiles(t)
	user := addUser(t, s, "user")
	for name, refused := range map[string]struct {
		content string
		want    error
	}{
		"text":            {"<svg onload=alert(1)>", ErrInvalidPicture},
		"a wide picture":  {pictureOfWidth(t, maxPictureSide+1), ErrInvalidPicture},
		"a large content": {pictureOfWidth(t, 1) + string(make([]byte, MaxPictureBytes)), ErrPictureTooLarge},
	} {
		if _, err := s.SetPicture(t.Context(), user, bytes.NewReader([]byte(refused.content))); !errors.Is(err, refused.want) {
			t.Errorf("%s gave %v, want %v", name, err, refused.want)
		}
	}
}
