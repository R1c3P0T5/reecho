package service

import (
	"errors"
	"image"
	"image/png"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// deletedFile returns a team file of two versions, which the captain has uploaded and deleted.
func deletedFile(t *testing.T, s *Service, captain Actor, challengeID string) model.Attachment {
	t.Helper()
	mustAddFile(t, s, captain, challengeID, model.SourceTeam, "dump.bin", "first")
	file := mustAddFile(t, s, captain, challengeID, model.SourceTeam, "dump.bin", "second")
	if err := s.DeleteAttachment(t.Context(), captain, file.ID); err != nil {
		t.Fatal(err)
	}
	return file
}

// The hourly job has not run yet, so the row is still there.
func TestExpiredFileIsNotListed(t *testing.T) {
	t.Parallel()
	s, _ := openServiceWithFiles(t)
	set := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	set(-deletionRetention - time.Minute)
	deletedFile(t, s, captain, challenge.ID)
	set(0)
	listed, err := s.Attachments(t.Context(), captain, challenge.ID)
	if err != nil || len(listed) != 0 {
		t.Errorf("the list holds %+v, %v", listed, err)
	}
	shown, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil || len(shown.Attachments) != 0 {
		t.Errorf("the challenge holds %+v, %v", shown.Attachments, err)
	}
}

func TestOnlyUploaderOrCaptainDeletesAndRestoresTeamFile(t *testing.T) {
	t.Parallel()
	s, _ := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	uploader := addMember(t, s, captain, teamID, "uploader")
	other := addMember(t, s, captain, teamID, "other")
	client := clientOf(t, s, uploader, teamID, "laptop")
	stranger := addUser(t, s, "stranger")
	addTeamWithHandle(t, s, stranger, "others")

	own := mustAddFile(t, s, client, challenge.ID, model.SourceTeam, "own.bin", "own")
	shared := mustAddFile(t, s, uploader, challenge.ID, model.SourceTeam, "shared.bin", "first")
	mustAddFile(t, s, other, challenge.ID, model.SourceTeam, "shared.bin", "second")
	handout := mustAddFile(t, s, captain, challenge.ID, model.SourceChallenge, "handout.bin", "handout")

	restore := func(actor Actor, id string) error {
		_, err := s.RestoreAttachment(t.Context(), actor, id)
		return err
	}
	remove := func(actor Actor, id string) error { return s.DeleteAttachment(t.Context(), actor, id) }
	for name, c := range map[string]struct {
		change func(Actor, string) error
		actor  Actor
		id     string
		want   error
	}{
		"deletion by another member":                      {remove, other, own.ID, ErrForbidden},
		"deletion by the API token of the uploader":       {remove, client, own.ID, ErrForbidden},
		"deletion by the uploader of one of two versions": {remove, uploader, shared.ID, ErrForbidden},
		"deletion by another team":                        {remove, stranger, own.ID, ErrNotFound},
		"deletion of a file from the organizers":          {remove, captain, handout.ID, ErrDeleteOrganizerFile},
		"restore of a file that is not deleted":           {restore, captain, own.ID, ErrNotFound},
	} {
		if err := c.change(c.actor, c.id); !errors.Is(err, c.want) {
			t.Errorf("%s: %v, want %v", name, err, c.want)
		}
	}

	if err := remove(uploader, own.ID); err != nil {
		t.Errorf("the uploader cannot delete the file that their client uploaded: %v", err)
	}
	if err := remove(captain, shared.ID); err != nil {
		t.Errorf("a captain cannot delete the file of members: %v", err)
	}
	for name, c := range map[string]struct {
		actor Actor
		id    string
		want  error
	}{
		"another member":                      {other, own.ID, ErrForbidden},
		"the API token of the uploader":       {client, own.ID, ErrForbidden},
		"the uploader of one of two versions": {uploader, shared.ID, ErrForbidden},
		"another team":                        {stranger, own.ID, ErrNotFound},
	} {
		if err := restore(c.actor, c.id); !errors.Is(err, c.want) {
			t.Errorf("restore by %s: %v, want %v", name, err, c.want)
		}
	}
	if err := restore(uploader, own.ID); err != nil {
		t.Errorf("the uploader cannot restore their file: %v", err)
	}
	if err := restore(captain, shared.ID); err != nil {
		t.Errorf("a captain cannot restore the file of members: %v", err)
	}
}

func TestDeletedFileIsClosedUntilRestored(t *testing.T) {
	t.Parallel()
	s, _ := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	client := clientOf(t, s, captain, teamID, "laptop")
	var encoded strings.Builder
	if err := png.Encode(&encoded, image.NewGray(image.Rect(0, 0, 30, 20))); err != nil {
		t.Fatal(err)
	}
	picture := encoded.String()
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "shot.png", "first")
	file := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "shot.png", picture)
	code, _, _, err := s.IssueDownloadCode(t.Context(), client, file.ID, nil)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteAttachment(t.Context(), captain, file.ID); err != nil {
		t.Fatal(err)
	}

	for name, actor := range map[string]Actor{"a member": captain, "an API token": client} {
		for version := int64(1); version <= 2; version++ {
			if _, err := contentOf(t, s, actor, file.ID, version); !errors.Is(err, ErrNotFound) {
				t.Errorf("version %d for %s: %v, want not found", version, name, err)
			}
		}
		if _, err := s.OpenAttachmentImage(t.Context(), actor, file.ID, 2); !errors.Is(err, ErrNotFound) {
			t.Errorf("the picture for %s: %v, want not found", name, err)
		}
	}
	if _, _, err := s.OpenAttachmentWithCode(t.Context(), code.Code, "192.0.2.1"); !errors.Is(err, ErrNotFound) {
		t.Errorf("a code from before the deletion: %v, want not found", err)
	}
	for _, version := range []*int64{nil, new(int64(1))} {
		if _, _, _, err := s.IssueDownloadCode(t.Context(), client, file.ID, version); !errors.Is(err, ErrNotFound) {
			t.Errorf("a new code: %v, want not found", err)
		}
	}
	listed, err := s.Attachments(t.Context(), captain, challenge.ID)
	if err != nil || len(listed) != 1 || listed[0].Deletion == nil || len(listed[0].Versions) != 0 {
		t.Errorf("the list holds %+v, %v, want the deleted file without versions", listed, err)
	}

	if _, err := s.SaveWriteup(t.Context(), captain, challenge.ID, 0, "![](shot.png)"); err != nil {
		t.Fatal(err)
	}
	archive, err := s.WriteupArchive(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	defer archive.Close()
	for _, archived := range archive.files {
		if archived.picture != "" {
			t.Errorf("the export holds %s of the deleted file", archived.path)
		}
	}

	restored, err := s.RestoreAttachment(t.Context(), captain, file.ID)
	if err != nil || restored.Deletion != nil || len(restored.Versions) != 2 {
		t.Fatalf("restored %+v, %v, want both versions", restored, err)
	}
	for version, want := range map[int64]string{1: "first", 2: picture} {
		if got, err := contentOf(t, s, captain, file.ID, version); got != want || err != nil {
			t.Errorf("version %d holds %q, %v", version, got, err)
		}
	}
}

func TestRestoreWaitsForTakenName(t *testing.T) {
	t.Parallel()
	s, _ := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	deleted := deletedFile(t, s, captain, challenge.ID)

	other := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "dump.bin", "second")
	if other.ID == deleted.ID || len(other.Versions) != 1 || other.Versions[0].Version != 1 {
		t.Errorf("the upload of the name became %+v, want another file", other)
	}
	if _, err := s.RestoreAttachment(t.Context(), captain, deleted.ID); !errors.Is(err, ErrFileNameTaken) {
		t.Errorf("restore while the name is taken: %v", err)
	}
	if err := s.DeleteAttachment(t.Context(), captain, other.ID); err != nil {
		t.Fatalf("a second file of the name cannot be deleted: %v", err)
	}
	if _, err := s.RestoreAttachment(t.Context(), captain, deleted.ID); err != nil {
		t.Errorf("restore after the name is free: %v", err)
	}
}

func TestPurgeReleasesOnlyUnusedContent(t *testing.T) {
	t.Parallel()
	s, dir := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	stranger := addUser(t, s, "stranger")
	otherChallenge := createChallenge(t, s, stranger, addTeamWithHandle(t, s, stranger, "others"))
	mustAddFile(t, s, stranger, otherChallenge.ID, model.SourceTeam, "theirs", "shared with a team")
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "copy", "shared in the team")
	file := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "dump", "shared with a team")
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "dump", "shared in the team")
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "dump", "only here")
	if err := s.PurgeAttachment(t.Context(), captain, file.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("purge of a file that is not deleted: %v", err)
	}
	if err := s.DeleteAttachment(t.Context(), captain, file.ID); err != nil {
		t.Fatal(err)
	}
	if err := s.PurgeAttachment(t.Context(), stranger, file.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("purge by another team: %v, want not found", err)
	}

	bytesOfTeam := func() (used int64) {
		t.Helper()
		err := s.store.Read(t.Context(), func(tx *store.Tx) (err error) {
			used, err = tx.AttachmentBytes(teamID)
			return err
		})
		if err != nil {
			t.Fatal(err)
		}
		return used
	}
	all := []string{hashOf("only here"), hashOf("shared in the team"), hashOf("shared with a team")}
	slices.Sort(all)
	s.removals.Wait()
	if got := storedFiles(t, s, dir); !slices.Equal(got, all) {
		t.Errorf("after the deletion the directory holds %v, want %v", got, all)
	}
	if want := int64(len("only here" + "shared in the team" + "shared with a team")); bytesOfTeam() != want {
		t.Errorf("after the deletion the files of the team take %d bytes, want %d", bytesOfTeam(), want)
	}

	if err := s.PurgeAttachment(t.Context(), captain, file.ID); err != nil {
		t.Fatal(err)
	}
	want := []string{hashOf("shared in the team"), hashOf("shared with a team")}
	slices.Sort(want)
	if got := storedFiles(t, s, dir); !slices.Equal(got, want) {
		t.Errorf("after the purge the directory holds %v, want %v", got, want)
	}
	if want := int64(len("shared in the team")); bytesOfTeam() != want {
		t.Errorf("after the purge the files of the team take %d bytes, want %d", bytesOfTeam(), want)
	}
}

func TestExpiredFileIsPurged(t *testing.T) {
	t.Parallel()
	s, dir := openServiceWithFiles(t)
	// The session of the captain ends before a deletion expires, so the deletions lie in the past.
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	setClock(time.Second - deletionRetention)
	file := deletedFile(t, s, captain, challenge.ID)

	setClock(0)
	s.purgeDeletedFiles(t.Context())
	if _, err := s.RestoreAttachment(t.Context(), captain, file.ID); err != nil {
		t.Fatalf("the file cannot be restored before its time: %v", err)
	}
	setClock(-deletionRetention)
	if err := s.DeleteAttachment(t.Context(), captain, file.ID); err != nil {
		t.Fatal(err)
	}
	setClock(0)
	if _, err := s.RestoreAttachment(t.Context(), captain, file.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("restore after the time: %v, want not found", err)
	}
	s.purgeDeletedFiles(t.Context())
	s.removals.Wait()
	listed, err := s.Attachments(t.Context(), captain, challenge.ID)
	if err != nil || len(listed) != 0 {
		t.Errorf("the list holds %+v, %v, want nothing", listed, err)
	}
	if got := storedFiles(t, s, dir); len(got) != 0 {
		t.Errorf("the directory holds %v", got)
	}
}

// The upload has received its content before the purge releases the same content.
func TestUploadOfContentUnderPurgeKeepsIt(t *testing.T) {
	t.Parallel()
	s, _ := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	file := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "old", "content")
	upload, err := s.StartUpload(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer upload.Close()
	if err := upload.Receive("new", strings.NewReader("content")); err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteAttachment(t.Context(), captain, file.ID); err != nil {
		t.Fatal(err)
	}
	if err := s.PurgeAttachment(t.Context(), captain, file.ID); err != nil {
		t.Fatal(err)
	}
	s.removals.Wait()
	added, _, err := upload.Add(t.Context(), model.SourceTeam)
	if err != nil {
		t.Fatal(err)
	}
	if got, err := contentOf(t, s, captain, added.ID, 1); got != "content" || err != nil {
		t.Errorf("the uploaded file holds %q, %v", got, err)
	}
}

func TestCurrentWriteupKeepsNamedFile(t *testing.T) {
	t.Parallel()
	s, _ := openServiceWithFiles(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	file := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "heap map.png", "content")

	version := int64(0)
	write := func(text string) {
		t.Helper()
		writeup, err := s.SaveWriteup(t.Context(), captain, challenge.ID, version, text)
		if err != nil {
			t.Fatal(err)
		}
		version = writeup.Version
	}
	for _, text := range []string{
		"![heap](<heap map.png>)",
		"See [the map](./heap%20map.png).",
		"See [the map][m].\n\n[m]: <heap map.png>",
		"- ![heap][m]\n\n- [m]: <heap map.png>",
		"> ![heap][m]\n>\n> [m]: <heap map.png>",
		"![heap][m]\n\n[m]:\n<heap map.png>",
		"> ![heap](\n> <heap map.png>)",
		"![heap](<heap map.png>\n\"title\"\n)",
	} {
		write(text)
		if err := s.DeleteAttachment(t.Context(), captain, file.ID); !errors.Is(err, ErrFileNamedByWriteup) {
			t.Errorf("writeup %q: %v, want a refusal", text, err)
		}
	}
	// Only earlier versions and code name it now.
	write("`[the map](<heap map.png>)`")
	if err := s.DeleteAttachment(t.Context(), captain, file.ID); err != nil {
		t.Errorf("the file cannot be deleted though only old text names it: %v", err)
	}
}
