package blob

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestReceiveStopsAtLimit(t *testing.T) {
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Receive(strings.NewReader("12345"), 4); !errors.Is(err, ErrTooLarge) {
		t.Errorf("content over the limit got %v", err)
	}
	upload, err := s.Receive(strings.NewReader("1234"), 4)
	if err != nil {
		t.Fatalf("content at the limit got %v", err)
	}
	upload.Discard()
	if left, _ := os.ReadDir(s.dir); len(left) != 0 {
		t.Errorf("refused and discarded uploads left %d files", len(left))
	}
}

func commit(t *testing.T, s *Store, content string) Hash {
	t.Helper()
	upload, err := s.Receive(strings.NewReader(content), 100)
	if err != nil {
		t.Fatal(err)
	}
	if err := upload.Commit(); err != nil {
		t.Fatal(err)
	}
	return upload.Hash
}

func namesIn(t *testing.T, s *Store) (names []string) {
	t.Helper()
	entries, err := os.ReadDir(s.dir)
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range entries {
		names = append(names, entry.Name())
	}
	return names
}

func TestStartRemovesOnlyTemporaryFiles(t *testing.T) {
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	used, unused := commit(t, s, "used"), commit(t, s, "unused")
	if _, err := s.Receive(strings.NewReader("an upload that a crash cut off"), 100); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(s.dir, removedPrefix+"1"), nil, 0o600); err != nil {
		t.Fatal(err)
	}

	if err := s.RemoveTemporary(); err != nil {
		t.Fatal(err)
	}
	// A database that was restored or lost does not name content that must stay.
	want := []string{used.String(), unused.String()}
	slices.Sort(want)
	if left := namesIn(t, s); !slices.Equal(left, want) {
		t.Errorf("%q are left, want the content %q", left, want)
	}
	files, bytes, err := s.Unused(func(hash Hash) bool { return hash == used })
	if files != 1 || bytes != int64(len("unused")) || err != nil {
		t.Errorf("%d unused files with %d bytes, %v, want one with %d", files, bytes, err, len("unused"))
	}
}

func TestRemovalDoesNotWaitForDeletion(t *testing.T) {
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	s.removing.Lock()
	hash := commit(t, s, "content")
	// The second file of the same content is removed instead of the first.
	commit(t, s, "content")
	if err := s.Remove(hash); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Open(hash); !errors.Is(err, fs.ErrNotExist) {
		t.Errorf("removed content got %v", err)
	}
	if left := namesIn(t, s); len(left) != 2 {
		t.Errorf("%q are left while the deletion is held, want two removed files", left)
	}
	s.removing.Unlock()
	s.removals.Wait()
	if left := namesIn(t, s); len(left) != 0 {
		t.Errorf("%q are left after the deletion", left)
	}
}

func TestRemoveSparesHeldContent(t *testing.T) {
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	upload, err := s.Receive(strings.NewReader("content"), 100)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.CommitAll([]*Upload{upload}); err != nil {
		t.Fatal(err)
	}
	for _, isHeld := range []bool{true, false} {
		if err := s.Remove(upload.Hash); errors.Is(err, ErrHeld) != isHeld || !isHeld && err != nil {
			t.Errorf("the removal of content with held %t got %v", isHeld, err)
		}
		file, err := s.Open(upload.Hash)
		if isHeld != (err == nil) {
			t.Errorf("after the removal of content with held %t, opening it got %v", isHeld, err)
		}
		if err == nil {
			_ = file.Close()
		}
		upload.Discard()
	}
	s.removals.Wait()
}
