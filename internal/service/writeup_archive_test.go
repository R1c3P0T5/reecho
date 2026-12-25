package service

import (
	"archive/zip"
	"bytes"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestUnreadablePictureLeavesNoArchive(t *testing.T) {
	s := openEmptyService(t)
	archive := &WriteupArchive{service: s, competitionID: emptyCompetition(t, s), files: []archivedFile{
		{path: "ctf/pwn/README.md", text: "![heap](heap.png)"},
		{path: "ctf/pwn/heap.png", picture: "no hash"},
	}}
	var written bytes.Buffer
	if err := archive.WriteZip(t.Context(), &written); err == nil {
		t.Error("the unreadable picture went unnoticed")
	}
	if _, err := zip.NewReader(bytes.NewReader(written.Bytes()), int64(written.Len())); err == nil {
		t.Error("the incomplete zip opens")
	}
}

func TestMissingPictureIsLeftOut(t *testing.T) {
	s := openEmptyService(t)
	archive := &WriteupArchive{service: s, competitionID: emptyCompetition(t, s), files: []archivedFile{
		{path: "ctf/pwn/heap.png", picture: strings.Repeat("0", 64)},
		{path: "ctf/pwn/README.md", text: "![heap](heap.png)"},
	}}
	var written bytes.Buffer
	if err := archive.WriteZip(t.Context(), &written); err != nil {
		t.Fatal(err)
	}
	read, err := zip.NewReader(bytes.NewReader(written.Bytes()), int64(written.Len()))
	if err != nil {
		t.Fatal(err)
	}
	if len(read.File) != 1 || read.File[0].Name != "ctf/pwn/README.md" {
		t.Errorf("the archive holds %d files", len(read.File))
	}
}

func TestCollectedLabelsStayApart(t *testing.T) {
	at := time.Now()
	text := "![a][shot] [Shot] [shot][] see[^1]\n\n[shot]: heap.png\n[^1]: note"
	challenges := []model.BoardChallenge{
		{ChallengeSummary: model.ChallengeSummary{ID: "a", Name: "a", State: model.StateSolved}},
		{ChallengeSummary: model.ChallengeSummary{ID: "b", Name: "b", State: model.StateSolved}},
	}
	writeups := map[string]model.Writeup{"a": {Text: text, At: &at}, "b": {Text: text, At: &at}}
	collected := archivedFiles("ctf", "CTF", challenges, writeups, nil)[0].text
	for _, n := range []string{"1", "2"} {
		want := strings.NewReplacer("N", n).Replace(
			"![a][shot-N] [Shot][Shot-N] [shot][shot-N] see[^1-N]\n\n[shot-N]: heap.png\n[^1-N]: note")
		if !strings.Contains(collected, want) {
			t.Errorf("the collected document lacks %q: %q", want, collected)
		}
	}
}

func TestOneWriteupArchiveForEachAccount(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	first, err := s.WriteupArchive(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.WriteupArchive(t.Context(), captain, challenge.CompetitionID); !errors.Is(err, ErrArchiveRunning) {
		t.Errorf("a second archive got %v", err)
	}
	first.Close()
	again, err := s.WriteupArchive(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	again.Close()
}

func TestPictureAddresses(t *testing.T) {
	replace := func(address string) (string, bool) {
		_, named := namedPicture(map[string]bool{"a b.png": true}, address)
		return "new", named
	}
	for text, want := range map[string]string{
		"![x](<a b.png>)":                     "![x](new)",
		"![heap [1]](<a b.png>)":              "![heap [1]](new)",
		"[note]: a%20b.png shows the heap":    "[note]: a%20b.png shows the heap",
		"![x](a%20b.png \"title\")":           "![x](new \"title\")",
		"![x](<a&#32;b.png>) ![y](a%20b.png)": "![x](new) ![y](new)",
		"[shot]: <./a b.png>":                 "[shot]: new",
		"`` ` ![x](<a b.png>) ``":             "`` ` ![x](<a b.png>) ``",
		"\\![x](<a b.png>)":                   "\\![x](<a b.png>)",
		"text\n\n    ![x](<a b.png>)":         "text\n\n    ![x](<a b.png>)",
		"~~~\n![x](<a b.png>)\n~~~":           "~~~\n![x](<a b.png>)\n~~~",
		"- item\n\n    ![x](<a b.png>)":       "- item\n\n    ![x](new)",
	} {
		if got := replacePictureAddresses(text, replace); got != want {
			t.Errorf("%q became %q, want %q", text, got, want)
		}
	}
}

// emptyCompetition is for an archive that a test builds itself.
func emptyCompetition(t *testing.T, s *Service) string {
	t.Helper()
	captain := addUser(t, s, "captain")
	return addCompetition(t, s, captain, addTeam(t, s, captain)).ID
}
