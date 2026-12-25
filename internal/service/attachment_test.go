package service

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
	"testing/iotest"
	"time"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func addFile(
	t *testing.T, s *Service, actor Actor, challengeID string, source model.AttachmentSource, name, content string,
) (model.Attachment, bool, error) {
	t.Helper()
	upload, err := s.StartUpload(t.Context(), actor, challengeID)
	if err != nil {
		return model.Attachment{}, false, err
	}
	defer upload.Close()
	if err := upload.Receive(name, strings.NewReader(content)); err != nil {
		return model.Attachment{}, false, err
	}
	return upload.Add(t.Context(), source)
}

func mustAddFile(
	t *testing.T, s *Service, actor Actor, challengeID string, source model.AttachmentSource, name, content string,
) model.Attachment {
	t.Helper()
	attachment, added, err := addFile(t, s, actor, challengeID, source, name, content)
	if err != nil || !added {
		t.Fatalf("file %s was added: %t, %v", name, added, err)
	}
	return attachment
}

func contentOf(t *testing.T, s *Service, actor Actor, attachmentID string, version int64) (string, error) {
	t.Helper()
	file, err := s.OpenAttachment(t.Context(), actor, attachmentID, version)
	if err != nil {
		return "", err
	}
	defer func() { _ = file.Content.Close() }()
	content, err := io.ReadAll(file.Content)
	if err != nil {
		t.Fatal(err)
	}
	return string(content), nil
}

// openServiceWithFiles returns the directory of the content too.
func openServiceWithFiles(t *testing.T) (s *Service, attachmentDir string) {
	t.Helper()
	dir := t.TempDir()
	return openService(t, filepath.Join(dir, "reecho.db")), filepath.Join(dir, "attachments")
}

// storedFiles waits for the removals and the deletions behind them.
func storedFiles(t *testing.T, s *Service, attachmentDir string) (names []string) {
	t.Helper()
	s.removals.Wait()
	isRemoved := func(name string) bool { return strings.HasPrefix(name, "removed-") }
	for range 500 {
		entries, err := os.ReadDir(attachmentDir)
		if err != nil {
			t.Fatal(err)
		}
		names = nil
		for _, entry := range entries {
			names = append(names, entry.Name())
		}
		if !slices.ContainsFunc(names, isRemoved) {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	return names
}

func hashOf(content string) string {
	hash := sha256.Sum256([]byte(content))
	return hex.EncodeToString(hash[:])
}

func TestUploadWithSameNameAddsVersion(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	agent := agentOf(t, s, captain, teamID, "laptop")

	first := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "solve.py", "one")
	if _, added, err := addFile(t, s, captain, challenge.ID, model.SourceTeam, "solve.py", "one"); err != nil || added {
		t.Errorf("the content of the current version was added again: %t, %v", added, err)
	}
	second := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "solve.py", "two")
	// The first content again is a change from the second.
	third := mustAddFile(t, s, agent, challenge.ID, model.SourceChallenge, "solve.py", "one")
	if second.ID != first.ID || third.ID != first.ID || len(third.Versions) != 3 || third.Source != model.SourceTeam {
		t.Errorf("uploads of one name by a person and an agent became %+v, want three versions of one file of the team", third)
	}
	for version, want := range []string{"one", "two", "one"} {
		if got, err := contentOf(t, s, captain, first.ID, int64(version+1)); got != want || err != nil {
			t.Errorf("version %d holds %q, %v, want %q", version+1, got, err, want)
		}
	}

	handout := mustAddFile(t, s, captain, challenge.ID, model.SourceChallenge, "solve.py", "from the organizers")
	mustAddFile(t, s, captain, challenge.ID, model.SourceChallenge, "libc.so", "libc")
	mustAddFile(t, s, captain, challenge.ID, model.SourceChallenge, "solve.py", "replaced")
	if handout.ID == first.ID {
		t.Error("a file from the organizers became a version of the file of the team with its name")
	}
	got := queryStrings(t, path, `SELECT concat_ws('|', r.version, r.changed, (
			SELECT group_concat(a.name || ' ' || f.attachment_version, ', ' ORDER BY a.name)
			FROM challenge_revision_files f JOIN attachments a ON a.id = f.attachment_id
			WHERE f.challenge_id = r.challenge_id AND f.version = r.version))
		FROM challenge_revisions r ORDER BY r.version`)
	want := []string{
		`1|[]`, `2|["files"]|solve.py 1`, `3|["files"]|libc.so 1, solve.py 1`, `4|["files"]|libc.so 1, solve.py 2`,
	}
	if !slices.Equal(got, want) {
		t.Errorf("the revisions have the files %q, want %q", got, want)
	}
	if current, _, err := s.Challenge(t.Context(), captain, challenge.ID); err != nil || current.Version != 4 {
		t.Errorf("the challenge has version %d, %v, want one for each change of the files from the organizers", current.Version, err)
	}
}

func TestAttachmentLimits(t *testing.T) {
	s, dir := openServiceWithFiles(t)
	captain, other := addUser(t, s, "captain"), addUser(t, s, "other")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, other, "others")
	challenge, otherChallenge := createChallenge(t, s, captain, teamID), createChallenge(t, s, other, otherTeamID)
	s.maxAttachmentBytes, s.maxTeamAttachmentBytes = 8, 12

	if _, _, err := addFile(t, s, captain, challenge.ID, model.SourceTeam, "large", "123456789"); !errors.Is(err, ErrFileTooLarge) {
		t.Errorf("a file over the limit got %v", err)
	}
	mustAddFile(t, s, other, otherChallenge.ID, model.SourceTeam, "others", "abcdefgh")
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "first", "12345678")
	// The same content under another name takes no room.
	mustAddFile(t, s, captain, challenge.ID, model.SourceChallenge, "copy", "12345678")
	for name, content := range map[string]string{"new content": "ABCDEFGH", "content of the other team": "abcdefgh"} {
		if _, _, err := addFile(t, s, captain, challenge.ID, model.SourceTeam, "second", content); !errors.Is(err, ErrQuotaExceeded) {
			t.Errorf("%s over the quota of the team got %v", name, err)
		}
	}
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "second", "abcd")
	s.maxAttachmentVersions = 3
	if _, _, err := addFile(t, s, captain, challenge.ID, model.SourceTeam, "third", "abcd"); !errors.Is(err, ErrTooManyAttachmentVersions) {
		t.Errorf("a version over the limit of the challenge got %v", err)
	}
	if left := storedFiles(t, s, dir); len(left) != 3 {
		t.Errorf("the directory holds %q, want the three contents that attachments have", left)
	}
}

func TestConcurrentUploadsKeepToQuota(t *testing.T) {
	const quotaFiles, uploads = 3, maxUploadsOfUser
	s, dir := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	s.maxTeamAttachmentBytes = quotaFiles

	var all sync.WaitGroup
	errs := make([]error, uploads)
	for i := range uploads {
		name := string(rune('a' + i))
		all.Go(func() { _, _, errs[i] = addFile(t, s, captain, challenge.ID, model.SourceTeam, name, name) })
	}
	all.Wait()
	accepted := 0
	for _, err := range errs {
		if err == nil {
			accepted++
		} else if !errors.Is(err, ErrQuotaExceeded) {
			t.Errorf("an upload over the quota got %v", err)
		}
	}
	if left := storedFiles(t, s, dir); accepted != quotaFiles || len(left) != quotaFiles {
		t.Errorf("%d uploads were accepted and left %d files, want %d of both", accepted, len(left), quotaFiles)
	}
}

func TestInterruptedUploadLeavesNothing(t *testing.T) {
	s, dir := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	disconnected := errors.New("the client is gone")
	content := io.MultiReader(strings.NewReader("first half"), iotest.ErrReader(disconnected))
	upload, err := s.StartUpload(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer upload.Close()
	if err := upload.Receive("file", content); !errors.Is(err, disconnected) {
		t.Errorf("an upload that broke off got %v", err)
	}
	if left := storedFiles(t, s, dir); len(left) != 0 {
		t.Errorf("an upload that broke off left %q", left)
	}
}

func TestDeletionKeepsContentOfOtherAttachments(t *testing.T) {
	s, dir := openServiceWithFiles(t)
	captain, other := addUser(t, s, "captain"), addUser(t, s, "other")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, other, "others")
	challenge, otherChallenge := createChallenge(t, s, captain, teamID), createChallenge(t, s, other, otherTeamID)

	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "shared", "in both teams")
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "own", "in one team")
	kept := mustAddFile(t, s, other, otherChallenge.ID, model.SourceTeam, "shared", "in both teams")
	if err := s.DeleteCompetition(t.Context(), captain, challenge.CompetitionID); err != nil {
		t.Fatal(err)
	}
	if got, err := contentOf(t, s, other, kept.ID, 1); got != "in both teams" || err != nil {
		t.Errorf("after the other team deleted its copy, the attachment holds %q, %v", got, err)
	}
	if left := storedFiles(t, s, dir); !slices.Equal(left, []string{hashOf("in both teams")}) {
		t.Errorf("the directory holds %q, want only the content that an attachment still has", left)
	}
	if err := s.DeleteChallenge(t.Context(), other, otherChallenge.ID); err != nil {
		t.Fatal(err)
	}
	if left := storedFiles(t, s, dir); len(left) != 0 {
		t.Errorf("the directory holds %q after the last attachment was deleted", left)
	}
}

// addFileAsCTFd adds a file from the organizers that no user uploaded.
func addFileAsCTFd(t *testing.T, s *Service, challenge model.Challenge, name, content string) model.Attachment {
	t.Helper()
	received, err := s.files.Receive(strings.NewReader(content), s.maxAttachmentBytes)
	if err != nil {
		t.Fatal(err)
	}
	upload := &AttachmentUpload{service: s, actor: ctfdSync, name: name, content: received}
	var attachment model.Attachment
	err = s.write(t.Context(), func(tx *store.Tx) error {
		attachment, _, err = upload.attach(tx, challenge, model.SourceChallenge)
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return attachment
}

func TestCTFdDeletionsRemoveContent(t *testing.T) {
	s := newSyncedTeam(t, ctfdtest.Challenge{ID: 1, Name: "Warm-up"}, ctfdtest.Challenge{ID: 2, Name: "Sequel", Locked: true})
	ours, _ := s.add(t, "Warm-up"), s.add(t, "warm-up")
	s.sync(t)
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, summary := range board.Challenges {
		if summary.ManagedBy != model.ManagedByCTFd {
			continue
		}
		challenge, _, err := s.Challenge(t.Context(), s.captain, summary.ID)
		if err != nil {
			t.Fatal(err)
		}
		attachment := addFileAsCTFd(t, s.Service, challenge, "handout.zip", summary.Name)
		if author := attachment.Current().Actor; author.System != model.SystemCTFd || author.User.ID != "" {
			t.Errorf("a file from CTFd has the author %+v", author)
		}
	}
	hasContent := func(content string) bool {
		s.removals.Wait()
		hash, _ := blob.ParseHash(hashOf(content))
		file, err := s.files.Open(hash)
		if err == nil {
			_ = file.Close()
		}
		return err == nil
	}

	if !hasContent("Warm-up") || !hasContent("???") {
		t.Fatal("the files from CTFd have no content")
	}
	if _, err := s.LinkChallengeToCTFd(t.Context(), s.captain, ours.ID, 1); err != nil {
		t.Fatal(err)
	}
	if hasContent("Warm-up") || !hasContent("???") {
		t.Error("the link did not remove the content of just the challenge that it deleted")
	}
	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	if hasContent("???") {
		t.Error("the removal of the connection left the content of a challenge that it deleted")
	}
}

func TestRevisionKeepsStoredAndListedFiles(t *testing.T) {
	remote := ctfdtest.Challenge{
		ID: 1, Name: "RSA", Files: []string{"/files/0a1b2c/rsa.py"}, Hints: []ctfdtest.Hint{{ID: 7, Title: "Offset"}},
	}
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := syncedTeam{Service: openService(t, path), ctfd: newCTFd(t, remote)}
	s.captain = addUser(t, s.Service, "captain")
	s.teamID = addTeam(t, s.Service, s.captain)
	s.competition = addCompetition(t, s.Service, s.captain, s.teamID)
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(s.ctfd)); err != nil {
		t.Fatal(err)
	}
	s.sync(t)
	mustAddFile(t, s.Service, s.captain, s.challenge(t, "RSA").ID, model.SourceChallenge, "handout.zip", "one")
	if synced := s.sync(t); !resultIs(synced, model.CTFdSyncResult{}) {
		t.Errorf("the sync after the upload gave %+v, want no change", synced.Result)
	}
	remote.Description = "Factor it."
	s.ctfd.SetChallenges(remote)
	s.sync(t)

	got := queryStrings(t, path, `SELECT concat_ws('|', r.version, r.changed, coalesce(r.system, 'user'),
			r.hints ->> '$[0].title', r.files ->> '$[0].name', (
			SELECT group_concat(a.name || ' ' || f.attachment_version)
			FROM challenge_revision_files f JOIN attachments a ON a.id = f.attachment_id
			WHERE f.challenge_id = r.challenge_id AND f.version = r.version))
		FROM challenge_revisions r ORDER BY r.version`)
	want := []string{
		`1|[]|ctfd|Offset|rsa.py`, `2|["files"]|user|Offset|rsa.py|handout.zip 1`,
		`3|["description"]|ctfd|Offset|rsa.py|handout.zip 1`,
	}
	if !slices.Equal(got, want) {
		t.Errorf("the revisions are %q, want %q", got, want)
	}
}

func TestDeletionDuringUploadKeepsContent(t *testing.T) {
	s, _ := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	upload, err := s.StartUpload(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer upload.Close()
	if err := upload.Receive("file", strings.NewReader("content")); err != nil {
		t.Fatal(err)
	}

	var attachment model.Attachment
	err = s.store.Write(t.Context(), func(tx *store.Tx) (err error) {
		attachment, _, err = upload.attach(tx, challenge, model.SourceTeam)
		// Another attachment with this content was deleted, and this one is not committed yet.
		s.removeUnusedContent(t.Context(), []string{hashOf("content")})
		time.Sleep(100 * time.Millisecond)
		return err
	})
	s.removals.Wait()
	if err != nil {
		t.Fatal(err)
	}
	if got, err := contentOf(t, s, captain, attachment.ID, 1); got != "content" || err != nil {
		t.Errorf("the deletion left the new attachment with %q, %v", got, err)
	}
}

func TestAttachmentNeverLacksContent(t *testing.T) {
	s, dir := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))

	// A directory in the place of the content makes the move fail.
	if err := os.Mkdir(filepath.Join(dir, hashOf("blocked")), 0o700); err != nil {
		t.Fatal(err)
	}
	if _, _, err := addFile(t, s, captain, challenge.ID, model.SourceTeam, "blocked", "blocked"); err == nil {
		t.Error("an upload whose content did not reach its place was accepted")
	}
	if attachments, err := s.Attachments(t.Context(), captain, challenge.ID); err != nil || len(attachments) != 0 {
		t.Errorf("the failed upload left %+v, %v", attachments, err)
	}
}

func TestFailedAddRemovesContent(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "reecho.db")
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	queryStrings(t, path, `CREATE TRIGGER refuse_versions BEFORE INSERT ON attachment_versions
		BEGIN SELECT raise(ABORT, 'refused by the test'); END`)
	_, _, err := addFile(t, s, captain, challenge.ID, model.SourceTeam, "file", "content")
	if err == nil || !strings.Contains(err.Error(), "refused by the test") {
		t.Fatalf("the add got %v", err)
	}
	if left := storedFiles(t, s, filepath.Join(dir, "attachments")); len(left) != 0 {
		t.Errorf("the failed add left %q", left)
	}
}

func TestAccessEndsDuringUpload(t *testing.T) {
	s, _ := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	upload, err := s.StartUpload(t.Context(), member, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer upload.Close()
	if err := upload.Receive("file", strings.NewReader("content")); err != nil {
		t.Fatal(err)
	}
	if err := s.RemoveMember(t.Context(), captain, teamID, member.user.ID); err != nil {
		t.Fatal(err)
	}
	if _, _, err := upload.Add(t.Context(), model.SourceTeam); !errors.Is(err, ErrNotFound) {
		t.Errorf("a member who was removed during the upload got %v", err)
	}
}

func TestUploadsInProgressAreLimited(t *testing.T) {
	s, _ := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	agent := agentOf(t, s, captain, teamID, "laptop")
	challenge := createChallenge(t, s, captain, teamID)
	start := func(actor Actor) (*AttachmentUpload, error) { return s.StartUpload(t.Context(), actor, challenge.ID) }
	var last *AttachmentUpload
	for i := range maxUploadsOfUser {
		by := []Actor{captain, agent}[i%2]
		upload, err := start(by)
		if err != nil {
			t.Fatal(err)
		}
		last = upload
	}
	if _, err := start(agent); !errors.Is(err, ErrTooManyUploads) {
		t.Errorf("one upload more than the limit got %v", err)
	}
	if _, err := start(member); err != nil {
		t.Errorf("the uploads of another member got %v", err)
	}
	last.Close()
	if _, err := start(captain); err != nil {
		t.Errorf("an upload after the end of another got %v", err)
	}
}

func TestAttachmentNameIsNoPath(t *testing.T) {
	s, dir := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	for _, name := range []string{
		"", " ", ".", "..", "../solve.py", "dir/solve.py", `..\solve.py`, "/etc/passwd", "solve\x00.py", "solve\n.py", "\xc3\xd8.zip",
		"evil\u202egpj.exe", strings.Repeat("a", maxFileNameCharacters+1),
	} {
		if _, _, err := addFile(t, s, captain, challenge.ID, model.SourceTeam, name, "content"); !errors.Is(err, ErrInvalidAttachmentName) {
			t.Errorf("the name %q got %v", name, err)
		}
	}
	for _, name := range []string{"..solve.py", "題目 (1).zip", `a"; filename="b.html`, strings.Repeat("檔", maxFileNameCharacters)} {
		attachment := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, name, name)
		if attachment.Name != name {
			t.Errorf("the name %q became %q", name, attachment.Name)
		}
	}
	for _, stored := range storedFiles(t, s, dir) {
		if len(stored) != hex.EncodedLen(sha256.Size) {
			t.Errorf("the directory holds %q, which is no hash", stored)
		}
	}
}

func TestAttachmentKeepsToItsTeam(t *testing.T) {
	s, dir := openServiceWithFiles(t)
	captain, outsider := addUser(t, s, "captain"), addUser(t, s, "outsider")
	teamID := addTeam(t, s, captain)
	addTeamWithHandle(t, s, outsider, "others")
	challenge := createChallenge(t, s, captain, teamID)
	attachment := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "solve.py", "content")
	otherCompetition, err := s.CreateCompetition(t.Context(), captain, model.Competition{CompetitionSummary: model.CompetitionSummary{
		TeamID: teamID, Handle: "second", Name: "Second",
	}})
	if err != nil {
		t.Fatal(err)
	}
	_, token := addAgent(t, s, captain, model.Agent{TeamID: teamID, Name: "second", CompetitionID: &otherCompetition.ID})
	for name, intruder := range map[string]Actor{
		"outsider": outsider, "agent of another competition": authenticateAgent(t, s, token),
	} {
		if _, err := contentOf(t, s, intruder, attachment.ID, 1); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s got %v for the content", name, err)
		}
		if _, err := s.Attachments(t.Context(), intruder, challenge.ID); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s got %v for the list", name, err)
		}
		if _, err := s.StartUpload(t.Context(), intruder, challenge.ID); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s got %v for an upload", name, err)
		}
	}
	if left := storedFiles(t, s, dir); len(left) != 1 {
		t.Errorf("refused uploads left %q in the directory", left)
	}
	if _, err := contentOf(t, s, captain, attachment.ID, 2); !errors.Is(err, ErrNotFound) {
		t.Errorf("a version that does not exist got %v", err)
	}
}
