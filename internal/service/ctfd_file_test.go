package service

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	handoutPath    = "/files/0a1b2c/handout.zip"
	newHandoutPath = "/files/3d4e5f/handout.zip"
)

// newFileTeam returns the data directory too.
func newFileTeam(t *testing.T, challenges ...ctfdtest.Challenge) (team syncedTeam, dir string) {
	t.Helper()
	dir = t.TempDir()
	team = syncedTeam{Service: openService(t, filepath.Join(dir, "reecho.db")), ctfd: newCTFd(t, challenges...)}
	team.captain = addUser(t, team.Service, "captain")
	team.teamID = addTeam(t, team.Service, team.captain)
	team.competition = addCompetition(t, team.Service, team.captain, team.teamID)
	if _, err := team.SetCTFdSource(t.Context(), team.captain, team.competition.ID, tokenInput(team.ctfd)); err != nil {
		t.Fatal(err)
	}
	return team, dir
}

func (s syncedTeam) syncOnSchedule(t *testing.T) model.PlatformSyncResult {
	t.Helper()
	return s.syncWith(t, s.store.Now(), scheduledDownloads)
}

func (s syncedTeam) syncWith(t *testing.T, now time.Time, policy downloadPolicy) model.PlatformSyncResult {
	t.Helper()
	result, err := s.syncCTFd(t.Context(), s.competition.ID, now, policy)
	if err != nil || result == nil {
		t.Fatalf("the sync gave %+v, %v", result, err)
	}
	return *result
}

// files lists the files of a challenge as "name version content", or with the reason in place of what is not stored.
func (s syncedTeam) files(t *testing.T, challenge string) (files []string) {
	t.Helper()
	for _, a := range s.challenge(t, challenge).Attachments {
		if a.NotStoredReason != nil {
			files = append(files, fmt.Sprintf("%s %d %s", a.Name, len(a.Versions), *a.NotStoredReason))
			continue
		}
		content, err := contentOf(t, s.Service, s.captain, a.ID, int64(len(a.Versions)))
		if err != nil {
			t.Fatal(err)
		}
		files = append(files, fmt.Sprintf("%s %d %s", a.Name, len(a.Versions), content))
	}
	return files
}

func (s syncedTeam) wantFiles(t *testing.T, when, challenge string, want ...string) {
	t.Helper()
	if got := s.files(t, challenge); !slices.Equal(got, want) {
		t.Errorf("%s, %s has the files %q, want %q", when, challenge, got, want)
	}
}

// revisions lists the revisions as "version|changed|author|files".
func revisions(t *testing.T, dir string) []string {
	t.Helper()
	return queryStrings(t, filepath.Join(dir, "reecho.db"), `SELECT concat_ws('|', r.version, r.changed, coalesce(r.system, 'user'), (
			SELECT group_concat(a.name || ' ' || coalesce(f.attachment_version, 'not stored'), ', ' ORDER BY a.name)
			FROM challenge_revision_files f JOIN attachments a ON a.id = f.attachment_id
			WHERE f.challenge_id = r.challenge_id AND f.version = r.version))
		FROM challenge_revisions r ORDER BY r.version`)
}

func refuseFile(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusForbidden) }

func TestSyncStoresFilesWithText(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}}
	s, dir := newFileTeam(t, remote)
	s.ctfd.SetFile(handoutPath, "one")
	s.sync(t)
	s.wantFiles(t, "after the first sync", "RSA", "handout.zip 1 one")
	first := s.challenge(t, "RSA").Attachments[0]
	if author := first.Current().Actor; first.Source != model.SourceChallenge || author.System != model.SystemSync || author.User.ID != "" {
		t.Errorf("a file from CTFd has the source %s and the author %+v", first.Source, author)
	}

	before := s.lastSeq(t)
	remote.Description, remote.Files = "Factor it.", []string{newHandoutPath, "/files/6a/note.txt"}
	s.ctfd.SetFile(newHandoutPath, "two")
	s.ctfd.SetFile("/files/6a/note.txt", "note")
	s.ctfd.SetChallenges(remote)
	s.syncOnSchedule(t)
	s.wantFiles(t, "after a change", "RSA", "handout.zip 2 two", "note.txt 1 note")
	if got := s.eventTypes(t, before); !slices.Equal(got, []string{"challenge_updated by sync"}) {
		t.Errorf("a change of the text and the files wrote %q", got)
	}

	// The organizer uploads the same content again.
	before = s.lastSeq(t)
	remote.Files = []string{"/files/7b/handout.zip", "/files/6a/note.txt"}
	s.ctfd.SetFile("/files/7b/handout.zip", "two")
	s.ctfd.SetChallenges(remote)
	s.syncOnSchedule(t)
	s.sync(t)
	if got := s.eventTypes(t, before); !slices.Equal(got, []string{"platform_sync_requested by captain"}) {
		t.Errorf("syncs without other content wrote %q", got)
	}

	remote.Files = remote.Files[1:]
	s.ctfd.SetChallenges(remote)
	s.syncOnSchedule(t)
	s.wantFiles(t, "after a removal", "RSA", "note.txt 1 note")
	if got, err := contentOf(t, s.Service, s.captain, first.ID, 1); got != "one" || err != nil {
		t.Errorf("the removed file has %q, %v as its first version", got, err)
	}
	want := []string{
		`1|[]|sync|handout.zip 1`, `2|["description","file:handout.zip","file:note.txt"]|sync|handout.zip 2, note.txt 1`,
		`3|["file:handout.zip"]|sync|note.txt 1`,
	}
	if got := revisions(t, dir); !slices.Equal(got, want) {
		t.Errorf("the revisions are %q, want %q", got, want)
	}
}

func TestFailedDownloadKeepsText(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath, "/files/9f/other.txt"}}
	s, dir := newFileTeam(t, remote)
	s.ctfd.SetFile(handoutPath, "one")
	s.ctfd.SetFile("/files/9f/other.txt", "other")
	s.sync(t)

	remote.Description, remote.Files[0] = "Factor it.", newHandoutPath
	s.ctfd.ServeFile(newHandoutPath, http.HandlerFunc(refuseFile))
	s.ctfd.SetChallenges(remote)
	s.syncOnSchedule(t)
	if rsa := s.challenge(t, "RSA"); rsa.Description != "Factor it." {
		t.Error("the failed download kept the text back")
	}
	s.wantFiles(t, "after a failed download", "RSA", "handout.zip 1 download_failed", "other.txt 1 other")
	before, second := s.lastSeq(t), s.store.Now().Add(11*time.Minute)
	s.syncWith(t, second, scheduledDownloads)
	if got := s.eventTypes(t, before); len(got) != 0 {
		t.Errorf("the second failure wrote %q", got)
	}

	s.ctfd.SetFile(newHandoutPath, "two")
	s.syncWith(t, second.Add(19*time.Minute), scheduledDownloads)
	s.wantFiles(t, "before four times the interval", "RSA", "handout.zip 1 download_failed", "other.txt 1 other")
	s.syncWith(t, second.Add(21*time.Minute), scheduledDownloads)
	s.wantFiles(t, "after the download", "RSA", "handout.zip 2 two", "other.txt 1 other")
	// CTFd listed the file already, so its content completes the version.
	want := []string{
		`1|[]|sync|handout.zip 1, other.txt 1`, `2|["description","file:handout.zip"]|sync|handout.zip 2, other.txt 1`,
	}
	if got := s.eventTypes(t, before); !slices.Equal(got, []string{"attachment_added by sync"}) {
		t.Errorf("the late file wrote %q", got)
	}
	if got := revisions(t, dir); !slices.Equal(got, want) {
		t.Errorf("the revisions are %q, want %q", got, want)
	}

	// CTFd no longer hands out what is stored.
	s.ctfd.SetFile(newHandoutPath, "three")
	s.ctfd.ServeFile(newHandoutPath, http.HandlerFunc(refuseFile))
	s.sync(t)
	s.wantFiles(t, "after a check that failed", "RSA", "handout.zip 2 two", "other.txt 1 other")
}

func TestLateFileBesideOtherChange(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}}
	s, dir := newFileTeam(t, remote)
	s.ctfd.ServeFile(handoutPath, http.HandlerFunc(refuseFile))
	s.sync(t)
	s.ctfd.SetFile(handoutPath, "one")
	remote.Description = "Factor it."
	s.ctfd.SetChallenges(remote)
	s.sync(t)
	want := []string{`1|[]|sync|handout.zip 1`, `2|["description"]|sync|handout.zip 1`}
	if got := revisions(t, dir); !slices.Equal(got, want) {
		t.Errorf("the revisions are %q, want %q", got, want)
	}
}

func TestScheduledSyncDownloadsOnce(t *testing.T) {
	t.Parallel()
	const largePath = "/files/1a/large.bin"
	s, _ := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath, largePath}})
	s.maxAttachmentBytes = 8
	var downloads atomic.Int32
	serve := func(content string) http.HandlerFunc {
		return func(w http.ResponseWriter, _ *http.Request) {
			downloads.Add(1)
			_, _ = io.WriteString(w, content)
		}
	}
	s.ctfd.ServeFile(handoutPath, serve("one"))
	s.ctfd.ServeFile(largePath, serve("123456789"))
	s.syncOnSchedule(t)
	s.wantFiles(t, "after the first sync", "RSA", "handout.zip 1 one", "large.bin 0 too_large")
	if n := downloads.Load(); n != 2 {
		t.Fatalf("the first sync downloaded %d files, want 2", n)
	}

	// An upload that names its path overwrites the content there.
	s.ctfd.ServeFile(handoutPath, serve("two"))
	s.syncOnSchedule(t)
	if n := downloads.Load(); n != 2 {
		t.Errorf("a scheduled sync downloaded %d known files again", n-2)
	}
	s.wantFiles(t, "after another scheduled sync", "RSA", "handout.zip 1 one", "large.bin 0 too_large")
	s.maxAttachmentBytes = 9
	s.sync(t)
	s.wantFiles(t, "after a requested sync", "RSA", "handout.zip 2 two", "large.bin 1 123456789")
}

func TestSyncKeepsToTeamQuota(t *testing.T) {
	t.Parallel()
	s, dir := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath, "/files/9f/other.txt"}})
	s.maxTeamAttachmentBytes = 12
	// Without a length, nothing is known before the download.
	serve := func(content string) http.HandlerFunc {
		return func(w http.ResponseWriter, _ *http.Request) {
			_ = http.NewResponseController(w).Flush()
			_, _ = io.WriteString(w, content)
		}
	}
	s.ctfd.ServeFile(handoutPath, serve("12345678"))
	s.ctfd.ServeFile("/files/9f/other.txt", serve("abcdefgh"))
	s.sync(t)
	s.wantFiles(t, "over the quota", "RSA", "handout.zip 1 12345678", "other.txt 0 quota_exceeded")
	if left := storedFiles(t, s.Service, filepath.Join(dir, "attachments")); len(left) != 1 {
		t.Errorf("the directory holds %q, want one file", left)
	}
}

func TestFileWaitsForDiskSpace(t *testing.T) {
	t.Parallel()
	s, _ := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}})
	var available atomic.Uint64
	available.Store(1 << 40)
	s.Service.files.DiskSpace = func(string) (uint64, uint64, error) { return available.Load(), 1 << 40, nil }
	var downloads atomic.Int32
	s.ctfd.ServeFile(handoutPath, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		if downloads.Add(1) == 1 {
			available.Store(0)
		}
		_, _ = io.WriteString(w, "one")
	}))
	s.syncOnSchedule(t)
	s.wantFiles(t, "without space for the download", "RSA", "handout.zip 0 pending")
	s.syncOnSchedule(t)
	if n := downloads.Load(); n != 1 {
		t.Errorf("a sync without space asked CTFd for %d files", n-1)
	}
	if _, _, err := addFile(t, s.Service, s.captain, s.challenge(t, "RSA").ID, model.SourceTeam, "a", "1"); !errors.Is(err, blob.ErrLowSpace) {
		t.Errorf("an upload without space got %v", err)
	}
	// A refusal is no failed download, so the next try does not wait.
	available.Store(1 << 40)
	version := s.challenge(t, "RSA").Version
	s.syncOnSchedule(t)
	s.wantFiles(t, "with space again", "RSA", "handout.zip 1 one")
	if after := s.challenge(t, "RSA").Version; after != version {
		t.Errorf("the late file made version %d of the challenge, after %d", after, version)
	}
}

func TestSyncKeepsFilesWithOneNameApart(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath, newHandoutPath, handoutPath}}
	s, _ := newFileTeam(t, remote)
	s.ctfd.SetFile(handoutPath, "one")
	s.ctfd.SetFile(newHandoutPath, "two")
	s.sync(t)
	s.wantFiles(t, "after the first sync", "RSA", "handout (2).zip 1 two", "handout.zip 1 one")

	remote.Files = []string{handoutPath, "/files/7b/handout.zip"}
	s.ctfd.SetFile("/files/7b/handout.zip", "three")
	s.ctfd.SetChallenges(remote)
	s.sync(t)
	s.wantFiles(t, "after one was replaced", "RSA", "handout (2).zip 2 three", "handout.zip 1 one")
}

func TestUploadStandsInForFileOnCTFd(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}}
	s, dir := newFileTeam(t, remote)
	s.ctfd.ServeFile(handoutPath, http.HandlerFunc(refuseFile))
	s.sync(t)
	upload := func(name, content string) {
		mustAddFile(t, s.Service, s.captain, s.challenge(t, "RSA").ID, model.SourceChallenge, name, content)
	}
	upload("handout.zip", "from a browser")
	upload("ours.txt", "ours")
	s.syncOnSchedule(t)
	s.wantFiles(t, "after the uploads", "RSA", "handout.zip 1 from a browser", "ours.txt 1 ours")

	remote.Files = nil
	s.ctfd.SetChallenges(remote)
	s.syncOnSchedule(t)
	s.wantFiles(t, "after the removal on CTFd", "RSA", "ours.txt 1 ours")
	upload("handout.zip", "from a browser")
	s.syncOnSchedule(t)
	s.wantFiles(t, "after an upload of the removed file", "RSA", "handout.zip 2 from a browser", "ours.txt 1 ours")
	want := []string{
		`1|[]|sync|handout.zip not stored`, `2|["files"]|user|handout.zip 1`, `3|["files"]|user|handout.zip 1, ours.txt 1`,
		`4|["file:handout.zip"]|sync|ours.txt 1`, `5|["files"]|user|handout.zip 2, ours.txt 1`,
	}
	if got := revisions(t, dir); !slices.Equal(got, want) {
		t.Errorf("the revisions are %q, want %q", got, want)
	}
}

func TestLinkedChallengeGetsFiles(t *testing.T) {
	t.Parallel()
	s, dir := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "Warm-up", Files: []string{handoutPath, newHandoutPath, "/files/9f/other.txt"}})
	s.ctfd.SetFile(handoutPath, "ours too")
	s.ctfd.SetFile(newHandoutPath, "second")
	s.ctfd.ServeFile("/files/9f/other.txt", http.HandlerFunc(refuseFile))
	ours, _ := s.add(t, "Warm-up"), s.add(t, "warm-up")
	mustAddFile(t, s.Service, s.captain, ours.ID, model.SourceChallenge, "handout.zip", "ours too")
	s.sync(t)
	if _, err := s.LinkChallengeToCTFd(t.Context(), s.captain, ours.ID, "1"); err != nil {
		t.Fatal(err)
	}
	stored := func() []string { return storedFiles(t, s.Service, filepath.Join(dir, "attachments")) }
	want := []string{"handout (2).zip 1 second", "handout.zip 1 ours too", "other.txt 0 download_failed"}
	stored()
	linked, _, err := s.Challenge(t.Context(), s.captain, ours.ID)
	if err != nil || linked.ManagedBy != model.ManagedByPlatform {
		t.Fatalf("the linked challenge is %+v, %v", linked, err)
	}
	if err := s.DeleteChallenge(t.Context(), s.captain, s.challenge(t, "warm-up").ID); err != nil {
		t.Fatal(err)
	}
	s.wantFiles(t, "after the link", "Warm-up", want...)
	s.syncOnSchedule(t)
	s.wantFiles(t, "after the next sync", "Warm-up", want...)
	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	s.wantFiles(t, "without the connection", "Warm-up", want...)
	if left := stored(); len(left) != 2 {
		t.Errorf("the directory holds %q, want two files", left)
	}
}

func TestOtherCTFdHasOtherFiles(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath, "/files/8c/note.txt", "/files/9f/other.txt"}}
	s, _ := newFileTeam(t, remote)
	s.ctfd.SetFile(handoutPath, "one")
	s.sync(t)
	remote.Files = remote.Files[:2]
	other := newCTFd(t, remote)
	other.SetFile(handoutPath, "two")
	other.ServeFile("/files/8c/note.txt", http.HandlerFunc(refuseFile))
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(other)); err != nil {
		t.Fatal(err)
	}
	s.syncOnSchedule(t)
	s.wantFiles(t, "after the move to another CTFd", "RSA", "handout.zip 2 two", "note.txt 1 download_failed")
}

// hang sends a part of the file and then nothing, until the client leaves.
func hang(started chan<- struct{}) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, "a part")
		_ = http.NewResponseController(w).Flush()
		started <- struct{}{}
		<-r.Context().Done()
	}
}

func TestSlowDownloadIsCutOff(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Description: "Factor it.", Files: []string{handoutPath}}
	s, dir := newFileTeam(t, remote)
	started := make(chan struct{}, 1)
	s.ctfd.ServeFile(handoutPath, hang(started))
	policy := downloadPolicy{requested: true, startWithin: time.Second, total: time.Second, maxBytes: maxSyncDownloadBytes, cutOff: model.NotStoredPending}
	now := s.store.Now()
	if _, err := s.syncCTFd(t.Context(), s.competition.ID, now, policy); err != nil {
		t.Fatal(err)
	}
	s.wantFiles(t, "after the time for downloads", "RSA", "handout.zip 0 pending")
	if next := s.source(t).NextSyncAt; next == nil || next.After(now) {
		t.Errorf("the next sync is at %v, want one at once", next)
	}
	if left := storedFiles(t, s.Service, filepath.Join(dir, "attachments")); len(left) != 0 {
		t.Errorf("the cut download left %q", left)
	}
}

func TestDownloadHoldsNoTransaction(t *testing.T) {
	s, dir := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{"/files/9f/other.txt", handoutPath}})
	started := make(chan struct{}, 1)
	s.ctfd.ServeFile(handoutPath, hang(started))
	ctx, stop := context.WithCancel(t.Context())
	defer stop()
	ended := make(chan error, 1)
	go func() {
		_, err := s.syncCTFd(ctx, s.competition.ID, s.store.Now(), scheduledDownloads)
		ended <- err
	}()
	<-started
	limited, cancel := context.WithTimeout(t.Context(), 2*time.Second)
	defer cancel()
	if _, err := s.CreateChallenge(limited, s.captain, model.Challenge{
		CompetitionID: s.competition.ID, ChallengeSummary: model.ChallengeSummary{Name: "Ours"},
	}); err != nil {
		t.Errorf("a write during a download got %v", err)
	}

	// The other file arrives meanwhile.
	time.Sleep(100 * time.Millisecond)
	stop()
	select {
	case err := <-ended:
		if !errors.Is(err, context.Canceled) {
			t.Errorf("the stopped sync got %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("the stop did not end the download")
	}
	if left := storedFiles(t, s.Service, filepath.Join(dir, "attachments")); len(left) != 0 {
		t.Errorf("the stopped download left %q", left)
	}
}

func TestDiscardedSyncLeavesNoFile(t *testing.T) {
	t.Parallel()
	s, dir := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}})
	s.ctfd.ServeFile(handoutPath, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		if err := s.DeleteCTFdSource(context.Background(), s.captain, s.competition.ID); err != nil {
			t.Error(err)
		}
		_, _ = io.WriteString(w, "content")
	}))
	if _, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID); !errors.Is(err, ErrCTFdSourceNotFound) {
		t.Errorf("a sync whose connection was removed got %v", err)
	}

	s, dir2 := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}})
	queryStrings(t, filepath.Join(dir2, "reecho.db"), `CREATE TRIGGER refuse_events BEFORE INSERT ON events
		WHEN new.system IS NOT NULL BEGIN SELECT raise(ABORT, 'refused by the test'); END`)
	if _, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID); err == nil || !strings.Contains(err.Error(), "refused by the test") {
		t.Fatalf("the sync got %v", err)
	}
	for _, dir := range []string{dir, dir2} {
		if left := storedFiles(t, s.Service, filepath.Join(dir, "attachments")); len(left) != 0 {
			t.Errorf("the sync without a result left %q", left)
		}
	}
}

func TestFileTokenIsNotStored(t *testing.T) {
	t.Parallel()
	s, dir := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath, newHandoutPath}})
	s.ctfd.ServeFile(newHandoutPath, http.HandlerFunc(refuseFile))
	s.sync(t)
	for _, name := range []string{"reecho.db", "reecho.db-wal"} {
		content, err := os.ReadFile(filepath.Join(dir, name))
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(content, []byte(ctfdtest.FileToken)) {
			t.Errorf("%s holds the token of a file", name)
		}
	}
}

func TestRemoteFileNameIsAllowed(t *testing.T) {
	t.Parallel()
	for name, want := range map[string]string{
		"handout.zip": "handout.zip", `a\b.zip`: "a_b.zip", "..": "file", "": "file", "/": "_", "evil\u202egpj.exe": "evil gpj.exe",
		"\u3164": "file",
	} {
		if got := remoteFileName(name); got != want {
			t.Errorf("%q became %q, want %q", name, got, want)
		}
	}
	long := strings.Repeat("a", maxFileNameCharacters-4) + ".zip"
	if got := numberedName(long, 2); len(got) != maxFileNameCharacters || !strings.HasSuffix(got, " (2).zip") {
		t.Errorf("the second file with a long name is %q", got)
	}
}

func TestMissingFilesKeepSyncGoingAfterEnd(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}}
	s, _ := newFileTeam(t, remote)
	end := s.store.Now().Add(time.Hour).Truncate(time.Second)
	_, err := s.UpdateCompetition(t.Context(), s.captain, s.competition.ID, model.CompetitionEdit{
		Version: s.competition.Version, Name: "CTF", StartsAt: new(end.Add(-2 * time.Hour)), EndsAt: &end,
	})
	if err != nil {
		t.Fatal(err)
	}
	stopped := requestedDownloads
	stopped.maxBytes = 0
	for _, requestedAt := range []time.Time{end.Add(time.Minute), end.Add(48 * time.Hour)} {
		s.syncWith(t, requestedAt, stopped)
		if !s.syncsAt(t, requestedAt.Add(time.Minute)) {
			t.Fatalf("no sync goes on with the files of the one %s after the end", requestedAt.Sub(end))
		}
		s.wantFiles(t, "after the next sync", "RSA", "handout.zip 1 "+handoutPath)
		if s.syncsAt(t, requestedAt.Add(10*time.Minute)) {
			t.Error("a sync ran though every file is there")
		}
		remote.Files = []string{newHandoutPath}
		s.ctfd.SetChallenges(remote)
		s.ctfd.SetFile(newHandoutPath, handoutPath)
	}

	remote.Files = []string{"/files/7b/refused.zip"}
	s.ctfd.SetChallenges(remote)
	s.ctfd.ServeFile("/files/7b/refused.zip", http.HandlerFunc(refuseFile))
	for _, requestedAt := range []time.Time{end.Add(96 * time.Hour), end.Add(120 * time.Hour)} {
		s.syncWith(t, requestedAt, requestedDownloads)
		if !s.syncsAt(t, requestedAt.Add(11*time.Minute)) || s.syncsAt(t, requestedAt.Add(61*time.Minute)) {
			t.Error("the syncs for a file that CTFd refuses do not go on for an hour")
		}
	}
}

func TestSyncStopsAtByteLimit(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA"}
	for i := range concurrentDownloads + 2 {
		remote.Files = append(remote.Files, fmt.Sprintf("/files/%d/%d.txt", i, i))
	}
	s, _ := newFileTeam(t, remote)
	policy, now := scheduledDownloads, s.store.Now()
	policy.maxBytes = 1
	s.syncWith(t, now, policy)
	stored := 0
	for _, a := range s.challenge(t, "RSA").Attachments {
		stored += len(a.Versions)
	}
	if stored != concurrentDownloads {
		t.Errorf("a sync over its limit stored %d files, want %d", stored, concurrentDownloads)
	}
	if next := s.source(t).NextSyncAt; next == nil || next.After(now) {
		t.Errorf("the next sync is at %v, want one at once", next)
	}
}

func TestRequestedSyncLeavesFileToNextOne(t *testing.T) {
	t.Parallel()
	s, _ := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}})
	s.maxTeamAttachmentBytes = 4
	// A download that waited for the content would take until its end.
	s.ctfd.ServeFile(handoutPath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Length", "5")
		_ = http.NewResponseController(w).Flush()
		<-r.Context().Done()
	}))
	short := scheduledDownloads
	short.total = time.Second
	s.syncWith(t, s.store.Now(), short)
	s.wantFiles(t, "over the quota", "RSA", "handout.zip 0 quota_exceeded")

	s.maxTeamAttachmentBytes = 5
	s.ctfd.SetFile(handoutPath, "12345")
	stopped := requestedDownloads
	stopped.maxBytes = 0
	s.syncWith(t, s.store.Now(), stopped)
	s.syncOnSchedule(t)
	s.wantFiles(t, "after the sync that follows", "RSA", "handout.zip 1 12345")
}

func TestFileRateLimitHoldsNextSync(t *testing.T) {
	t.Parallel()
	s, _ := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}})
	s.ctfd.ServeFile(handoutPath, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Retry-After", "1500")
		w.WriteHeader(http.StatusTooManyRequests)
	}))
	now := s.store.Now().Truncate(time.Second)
	s.syncWith(t, now, requestedDownloads)
	if next := s.source(t).NextSyncAt; next == nil || next.Sub(now) != 25*time.Minute {
		t.Errorf("after CTFd asked to wait 25 minutes the next sync is at %v, now is %v", next, now)
	}
}

func TestFilesComeOnlyFromAllowedAddresses(t *testing.T) {
	t.Parallel()
	s, _ := newFileTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}})
	strict, err := Open(t.Context(), Config{DatabasePath: filepath.Join(t.TempDir(), "reecho.db"), AttachmentDir: t.TempDir()})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = strict.Close() }()
	s.Service.ctfd.Files = strict.ctfd.Files
	s.sync(t)
	s.wantFiles(t, "without an allowed network", "RSA", "handout.zip 0 address_not_allowed")
}

func TestLockedChallengeWithFilesStays(t *testing.T) {
	t.Parallel()
	remote := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}}
	s, _ := newFileTeam(t, remote)
	s.sync(t)
	remote.Locked = true
	s.ctfd.SetChallenges(remote)
	s.sync(t)
	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	s.wantFiles(t, "without the connection", "RSA", "handout.zip 1 "+handoutPath)
}

// The first transaction takes the challenge back whose name the other two have.
func TestSyncInManyTransactions(t *testing.T) {
	t.Parallel()
	first, second := ctfdtest.Challenge{ID: 1, Name: "RSA", Files: []string{handoutPath}}, ctfdtest.Challenge{ID: 2, Name: "RSA"}
	s, _ := newFileTeam(t, first)
	s.maxSyncWriteTime = 0
	s.sync(t)
	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	s.add(t, "RSA")
	s.ctfd.SetChallenges(first, second, ctfdtest.Challenge{ID: 3, Name: "New", Files: []string{newHandoutPath}})
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(s.ctfd)); err != nil {
		t.Fatal(err)
	}
	if result := s.syncOnSchedule(t); result.Linked != 2 || result.Added != 1 {
		t.Errorf("the sync gave %+v, want 2 linked and 1 added", result)
	}
	s.wantFiles(t, "after the sync", "New", "handout.zip 1 "+newHandoutPath)
	s.ctfd.SetChallenges()
	if result := s.syncOnSchedule(t); result.Missing != 3 {
		t.Errorf("the sync gave %+v, want 3 missing", result)
	}
}

// writeDuringSync runs fn between two transactions of a sync, after the one that added the first challenge.
func (s syncedTeam) writeDuringSync(t *testing.T, fn func(tx *store.Tx, first string) error) error {
	t.Helper()
	remote := []ctfdtest.Challenge{{ID: 1, Name: "First", Files: []string{handoutPath}}}
	for id := range int64(30) {
		remote = append(remote, ctfdtest.Challenge{ID: id + 2, Name: fmt.Sprintf("Later %d", id)})
	}
	s.ctfd.SetChallenges(remote...)
	s.maxSyncWriteTime = 0
	ended := make(chan error, 1)
	go func() {
		_, err := s.syncCTFd(t.Context(), s.competition.ID, s.store.Now(), scheduledDownloads)
		ended <- err
	}()
	for wrote := false; !wrote; {
		err := s.write(t.Context(), func(tx *store.Tx) error {
			challenges, err := tx.ChallengeKeys(s.competition.ID)
			if err != nil || len(challenges) == 0 {
				return err
			}
			if wrote = true; len(challenges) > len(remote)/2 {
				t.Fatalf("the sync had %d challenges before the test could write", len(challenges))
			}
			first := slices.IndexFunc(challenges, func(c store.ChallengeKey) bool { return c.Name == "First" })
			return fn(tx, challenges[first].ID)
		})
		if err != nil {
			t.Fatal(err)
		}
	}
	return <-ended
}

func TestReplacedSourceStopsSyncBetweenTransactions(t *testing.T) {
	t.Parallel()
	s, _ := newFileTeam(t)
	source := s.source(t)
	before := 0
	err := s.writeDuringSync(t, func(tx *store.Tx, _ string) error {
		challenges, err := tx.ChallengeKeys(s.competition.ID)
		before = len(challenges)
		return errors.Join(err, tx.ReplaceCTFdSource(source, []byte("another credential")))
	})
	if !errors.Is(err, ErrCTFdSourceChanged) {
		t.Errorf("a sync whose connection was replaced got %v", err)
	}
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil || len(board.Challenges) != before {
		t.Errorf("the sync went on from %d to %d challenges, %v", before, len(board.Challenges), err)
	}
}

func TestContentReleasedDuringSyncIsRemoved(t *testing.T) {
	t.Parallel()
	s, dir := newFileTeam(t)
	if err := s.writeDuringSync(t, func(tx *store.Tx, first string) error { return tx.DeleteChallenge(first) }); err != nil {
		t.Fatal(err)
	}
	if left := storedFiles(t, s.Service, filepath.Join(dir, "attachments")); len(left) != 0 {
		t.Errorf("the directory holds %q, which no challenge has", left)
	}
}

func TestRequestedSyncsOfTeamAreLimited(t *testing.T) {
	t.Parallel()
	s, _ := newFileTeam(t)
	for range maxRequestedSyncsOfTeam {
		s.syncsOfTeams.acquire(s.teamID, maxRequestedSyncsOfTeam)
	}
	if _, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID); !errors.Is(err, ErrTooManyCTFdSyncs) {
		t.Errorf("one more sync of the team got %v", err)
	}
	s.syncsOfTeams.release(s.teamID)
	s.sync(t)
}
