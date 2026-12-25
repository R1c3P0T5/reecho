package service

import (
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"testing"
	"testing/iotest"
	"time"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func problemOf(status model.SystemStatus, problem model.ProblemType) *model.Problem {
	i := slices.IndexFunc(status.Problems, func(p model.Problem) bool { return p.Type == problem })
	if i < 0 {
		return nil
	}
	return &status.Problems[i]
}

func systemStatus(t *testing.T, s *Service, actor Actor) model.SystemStatus {
	t.Helper()
	status, err := s.SystemStatus(t.Context(), actor)
	if err != nil {
		t.Fatal(err)
	}
	return status
}

func TestSystemStatusRefusesAPITokenOfAdministrator(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	client := clientOf(t, s, captain, addTeam(t, s, captain), "client")
	client.user.IsAdmin = true
	if _, err := s.SystemStatus(t.Context(), client); !errors.Is(err, ErrForbidden) {
		t.Errorf("got %v, want %v", err, ErrForbidden)
	}
}

func TestFailingSyncNamesOnlyTeam(t *testing.T) {
	t.Parallel()
	team := newSyncedTeam(t)
	// Fixed texts of the status contain the name that the competition has at first.
	team.competition.Name = "Harbor Finals"
	_, err := team.UpdateCompetition(t.Context(), team.captain, team.competition.ID, model.CompetitionEdit{
		Version: team.competition.Version, Name: team.competition.Name,
	})
	if err != nil {
		t.Fatal(err)
	}
	admin := team.captain
	admin.user.IsAdmin = true
	team.ctfd.Override(func(w http.ResponseWriter, _ *http.Request) bool {
		w.WriteHeader(http.StatusInternalServerError)
		return true
	})

	for attempt := 1; attempt <= failuresOfFailingSync; attempt++ {
		team.sync(t)
		found := problemOf(systemStatus(t, team.Service, admin), model.ProblemFailingSync)
		if (found != nil) != (attempt == failuresOfFailingSync) {
			t.Fatalf("after %d failures the problem is %v", attempt, found)
		}
	}
	answer, err := json.Marshal(systemStatus(t, team.Service, admin))
	if err != nil {
		t.Fatal(err)
	}
	for _, secret := range []string{team.competition.Name, team.competition.ID, team.ctfd.URL} {
		if strings.Contains(string(answer), secret) {
			t.Errorf("the status shows %q: %s", secret, answer)
		}
	}
}

func TestSystemStatusReportsOldBackup(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := openService(t, path)
	admin := addUser(t, s, "admin")
	admin.user.IsAdmin = true
	if problemOf(systemStatus(t, s, admin), model.ProblemNoRecentBackup) == nil {
		t.Error("no problem without a backup")
	}
	if err := store.RecordBackup(t.Context(), path); err != nil {
		t.Fatal(err)
	}
	if found := problemOf(systemStatus(t, s, admin), model.ProblemNoRecentBackup); found != nil {
		t.Errorf("a new backup leaves %v", found)
	}
	s.store.Now = func() time.Time { return time.Now().Add(maxBackupAge + 25*time.Hour) }
	found := problemOf(systemStatus(t, s, admin), model.ProblemNoRecentBackup)
	if found == nil || found.Days == nil || *found.Days != 8 {
		t.Errorf("an old backup gives %v", found)
	}
}

func TestSystemStatusLeavesOutSizeThatCannotBeRead(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	s := openService(t, filepath.Join(dir, "reecho.db"))
	admin := addUser(t, s, "admin")
	admin.user.IsAdmin = true
	closed := filepath.Join(dir, "attachments", "closed")
	if err := os.MkdirAll(closed, 0o000); err != nil {
		t.Fatal(err)
	}
	if _, err := os.ReadDir(closed); err == nil {
		t.Skip("permissions do not apply here")
	}
	t.Cleanup(func() { _ = os.Chmod(closed, 0o700) }) //nolint:gosec // a directory needs x

	status := systemStatus(t, s, admin)
	if status.FileBytes != nil || status.DatabaseBytes == nil {
		t.Errorf("got files %v and database %v", status.FileBytes, status.DatabaseBytes)
	}
}

func TestSystemStatusReportsFullDisk(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	admin := addUser(t, s, "admin")
	admin.user.IsAdmin = true
	s.files.DiskSpace = func(string) (uint64, uint64, error) { return 1 << 39, 1 << 40, nil }
	if _, err := s.files.Receive(iotest.ErrReader(syscall.ENOSPC), 100); !errors.Is(err, blob.ErrLowSpace) {
		t.Fatal(err)
	}
	if found := problemOf(systemStatus(t, s, admin), model.ProblemLowSpace); found == nil || !found.Full {
		t.Errorf("a full disk gives %v", found)
	}
}

func TestSystemStatusLeavesOutCTFdThatHasNotOpened(t *testing.T) {
	t.Parallel()
	team := newSyncedTeam(t)
	admin := team.captain
	admin.user.IsAdmin = true
	team.ctfd.Override(func(w http.ResponseWriter, _ *http.Request) bool {
		w.WriteHeader(http.StatusForbidden)
		return true
	})
	for range failuresOfFailingSync {
		team.sync(t)
	}
	if found := problemOf(systemStatus(t, team.Service, admin), model.ProblemFailingSync); found != nil {
		t.Errorf("a CTFd that never opened gives %v", found)
	}
}
