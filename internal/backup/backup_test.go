package backup

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"image"
	"image/png"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/databasetest"
	"github.com/R1c3P0T5/reecho/internal/datadir"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type server struct {
	dir     string
	service *service.Service
	actor   service.Actor
	teamID  string
}

// startServer keeps the service open, so that its latest writes are in the -wal file.
func startServer(t *testing.T) *server {
	t.Helper()
	dir := filepath.Join(t.TempDir(), "data")
	if err := os.Mkdir(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	databasetest.Create(t, datadir.Database(dir))
	s, err := service.Open(t.Context(), service.Config{
		DatabasePath: datadir.Database(dir), AttachmentDir: datadir.Attachments(dir),
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	if _, err := s.CreateFirstUser(t.Context(), "admin", "first password"); err != nil {
		t.Fatal(err)
	}
	logIn := func(password string) service.Actor {
		session, _, err := s.LogIn(t.Context(), service.Actor{}, "admin", password)
		if err != nil {
			t.Fatal(err)
		}
		actor, err := s.Authenticate(t.Context(), session.Token, "")
		if err != nil {
			t.Fatal(err)
		}
		return actor
	}
	if err := s.ChangePassword(t.Context(), logIn("first password"), "first password", "second password"); err != nil {
		t.Fatal(err)
	}
	actor := logIn("second password")
	team, err := s.CreateTeam(t.Context(), actor, model.Team{Handle: "team", Name: "Team"})
	if err != nil {
		t.Fatal(err)
	}
	return &server{dir: dir, service: s, actor: actor, teamID: team.ID}
}

// upload returns the challenge that it creates for the file and the path of the stored content.
func (s *server) upload(t *testing.T, name, content string) (challengeID, path string) {
	t.Helper()
	competition, err := s.service.CreateCompetition(t.Context(), s.actor, model.Competition{
		CompetitionSummary: model.CompetitionSummary{TeamID: s.teamID, Handle: name, Name: name},
	})
	if err != nil {
		t.Fatal(err)
	}
	challenge, err := s.service.CreateChallenge(t.Context(), s.actor,
		model.Challenge{CompetitionID: competition.ID, Name: name, Category: "misc"})
	if err != nil {
		t.Fatal(err)
	}
	upload, err := s.service.StartUpload(t.Context(), s.actor, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer upload.Close()
	if err := upload.Receive(name, strings.NewReader(content)); err != nil {
		t.Fatal(err)
	}
	if _, _, err := upload.Add(t.Context(), model.SourceTeam); err != nil {
		t.Fatal(err)
	}
	hash := sha256.Sum256([]byte(content))
	return challenge.ID, filepath.Join(datadir.Attachments(s.dir), hex.EncodeToString(hash[:]))
}

func assertNothingAt(t *testing.T, target string) {
	t.Helper()
	left, err := os.ReadDir(filepath.Dir(target))
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range left {
		if strings.Contains(entry.Name(), filepath.Base(target)) {
			t.Errorf("%s is left", entry.Name())
		}
	}
}

func TestBackupWhileServerWritesAndDeletes(t *testing.T) {
	s := startServer(t)
	s.upload(t, "kept", "kept content")
	deleted, deletedPath := s.upload(t, "deleted", "deleted content")
	t.Cleanup(func() { afterSnapshot = func() {} })
	afterSnapshot = func() {
		afterSnapshot = func() {}
		s.upload(t, "added", "added content")
		if err := s.service.DeleteChallenge(t.Context(), s.actor, deleted); err != nil {
			t.Fatal(err)
		}
		// The service removes the file after the write.
		for _, err := os.Stat(deletedPath); err == nil; _, err = os.Stat(deletedPath) {
		}
	}

	target := filepath.Join(t.TempDir(), "backup")
	written, err := Write(t.Context(), s.dir, target)
	if err != nil {
		t.Fatal(err)
	}
	// The second snapshot has the upload and not the deleted file.
	if written.Attachments != 2 {
		t.Errorf("the backup counts %d attachments, want 2", written.Attachments)
	}

	restored := filepath.Join(t.TempDir(), "data")
	got, err := Restore(t.Context(), target, restored, false)
	if err != nil || got != written {
		t.Errorf("restored %+v, %v, want %+v", got, err, written)
	}
}

// logged returns what fn writes to standard error, where the log goes.
func logged(t *testing.T, fn func()) string {
	t.Helper()
	file, err := os.CreateTemp(t.TempDir(), "log")
	if err != nil {
		t.Fatal(err)
	}
	stderr := os.Stderr
	os.Stderr = file
	defer func() { os.Stderr = stderr }()
	fn()
	written, err := os.ReadFile(file.Name())
	if err != nil {
		t.Fatal(err)
	}
	return string(written)
}

func TestBadFileDoesNotCostTheBackup(t *testing.T) {
	for name, damage := range map[string]func(string) error{
		"changed": func(path string) error { return os.WriteFile(path, []byte("CONTENT"), 0o600) },
		"missing": os.Remove,
		"unreadable": func(path string) error {
			return errors.Join(os.Remove(path), os.Mkdir(path, 0o700))
		},
	} {
		s := startServer(t)
		s.upload(t, "kept", "kept content")
		_, path := s.upload(t, "bad", "content")
		if err := damage(path); err != nil {
			t.Fatal(err)
		}

		target := filepath.Join(t.TempDir(), "backup")
		var written Summary
		var err error
		log := logged(t, func() { written, err = Write(t.Context(), s.dir, target) })
		if !errors.Is(err, ErrIncomplete) || written.Attachments != 1 || written.Missing != 1 {
			t.Errorf("%s: wrote %+v, %v, want one attachment of two", name, written, err)
		}
		if !strings.Contains(log, `attachment "bad" version 1 of challenge "bad"`) {
			t.Errorf("%s: the log does not name the file: %s", name, log)
		}
		if _, err := Verify(t.Context(), target); err == nil {
			t.Errorf("%s: verified an incomplete backup", name)
		}
		restored := filepath.Join(t.TempDir(), "data")
		if _, err := Restore(t.Context(), target, restored, false); err == nil {
			t.Errorf("%s: restored an incomplete backup", name)
		}
		assertNothingAt(t, restored)
		got, err := Restore(t.Context(), target, restored, true)
		if err != nil || got != written {
			t.Errorf("%s: restored %+v, %v, want %+v", name, got, err, written)
		}
	}
}

func TestExistingTargetStays(t *testing.T) {
	s := startServer(t)
	backup := filepath.Join(t.TempDir(), "backup")
	if _, err := Write(t.Context(), s.dir, backup); err != nil {
		t.Fatal(err)
	}
	empty := t.TempDir()
	file := filepath.Join(t.TempDir(), "file")
	if err := os.WriteFile(file, []byte("mine"), 0o600); err != nil {
		t.Fatal(err)
	}

	for _, target := range []string{empty, file} {
		before, err := os.Stat(target)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := Write(t.Context(), s.dir, target); err == nil {
			t.Errorf("backed up onto %s", target)
		}
		if _, err := Restore(t.Context(), backup, target, false); err == nil {
			t.Errorf("restored onto %s", target)
		}
		if after, err := os.Stat(target); err != nil || !os.SameFile(before, after) || before.Size() != after.Size() {
			t.Errorf("%s was replaced, %v", target, err)
		}
	}
}

func TestTargetInsideDataDirectory(t *testing.T) {
	s := startServer(t)
	link := filepath.Join(t.TempDir(), "link")
	if err := os.Symlink(datadir.Attachments(s.dir), link); err != nil {
		t.Skip(err)
	}
	for _, target := range []string{filepath.Join(s.dir, "backup"), filepath.Join(link, "backup")} {
		if _, err := Write(t.Context(), s.dir, target); err == nil {
			t.Errorf("backed up to %s", target)
		}
		if _, err := os.Lstat(target); !errors.Is(err, fs.ErrNotExist) {
			t.Errorf("%s exists, %v", target, err)
		}
	}
}

func TestBackupCarriesLogos(t *testing.T) {
	s := startServer(t)
	competition, err := s.service.CreateCompetition(t.Context(), s.actor, model.Competition{
		CompetitionSummary: model.CompetitionSummary{TeamID: s.teamID, Handle: "ctf", Name: "CTF"},
	})
	if err != nil {
		t.Fatal(err)
	}
	var picture bytes.Buffer
	if err := png.Encode(&picture, image.NewGray(image.Rect(0, 0, 1, 1))); err != nil {
		t.Fatal(err)
	}
	competition, err = s.service.SetCompetitionLogo(t.Context(), s.actor, competition.ID, &picture)
	if err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(t.TempDir(), "backup")
	if summary, err := Write(t.Context(), s.dir, target); err != nil || summary.Attachments != 1 {
		t.Fatalf("create gave %+v, %v", summary, err)
	}
	if err := os.Remove(filepath.Join(datadir.Attachments(target), *competition.Logo)); err != nil {
		t.Fatal(err)
	}
	if summary, err := Verify(t.Context(), target); err == nil || summary.Missing != 1 {
		t.Errorf("verify without the logo gave %+v, %v", summary, err)
	}
}

func TestBackupCarriesProfilePictures(t *testing.T) {
	s := startServer(t)
	var picture bytes.Buffer
	if err := png.Encode(&picture, image.NewGray(image.Rect(0, 0, 1, 1))); err != nil {
		t.Fatal(err)
	}
	account, err := s.service.SetPicture(t.Context(), s.actor, &picture)
	if err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(t.TempDir(), "backup")
	if summary, err := Write(t.Context(), s.dir, target); err != nil || summary.Attachments != 1 {
		t.Fatalf("create gave %+v, %v", summary, err)
	}
	if err := os.Remove(filepath.Join(datadir.Attachments(target), *account.Picture)); err != nil {
		t.Fatal(err)
	}
	if summary, err := Verify(t.Context(), target); err == nil || summary.Missing != 1 {
		t.Errorf("verify without the picture gave %+v, %v", summary, err)
	}
}
