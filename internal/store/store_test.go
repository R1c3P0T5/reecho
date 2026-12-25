package store

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"testing"
)

func TestOpenTightensExistingFiles(t *testing.T) {
	path := filepath.Join(t.TempDir(), "50% done?#1.db")
	first, err := Open(t.Context(), path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = first.Close() })
	if _, err := first.write.ExecContext(t.Context(), "CREATE TABLE t (id INTEGER)"); err != nil {
		t.Fatal(err)
	}
	files := []string{path, path + "-wal", path + "-shm"}
	for _, name := range files {
		if err := os.Chmod(name, 0o644); err != nil {
			t.Fatal(err)
		}
	}

	second, err := Open(t.Context(), path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = second.Close() })
	for _, name := range files {
		info, err := os.Stat(name)
		if err != nil {
			t.Fatal(err)
		}
		if info.Mode().Perm() != 0o600 {
			t.Errorf("%s has mode %o, want 600", filepath.Base(name), info.Mode().Perm())
		}
	}
}

func TestWriteWaitsForOtherProcess(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	stores := make([]*Store, 2)
	for i := range stores {
		s, err := Open(t.Context(), path)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = s.Close() })
		stores[i] = s
	}
	if _, err := stores[0].write.ExecContext(t.Context(), "CREATE TABLE counter AS SELECT 0 AS n"); err != nil {
		t.Fatal(err)
	}

	const rounds = 50
	var writers sync.WaitGroup
	for _, s := range stores {
		writers.Go(func() {
			for range rounds {
				err := s.Write(t.Context(), func(tx *Tx) error {
					var n int
					if err := tx.row("SELECT n FROM counter").Scan(&n); err != nil {
						return err
					}
					return tx.exec("UPDATE counter SET n = ?", n+1)
				})
				if err != nil {
					t.Error(err)
				}
			}
		})
	}
	writers.Wait()

	var n int
	err := stores[0].Read(t.Context(), func(tx *Tx) error { return tx.row("SELECT n FROM counter").Scan(&n) })
	if err != nil {
		t.Fatal(err)
	}
	if n != 2*rounds {
		t.Errorf("counter is %d, want %d", n, 2*rounds)
	}
}

func TestWriteReportsFullDisk(t *testing.T) {
	s, err := Open(t.Context(), filepath.Join(t.TempDir(), "reecho.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	write := func() error {
		return s.Write(t.Context(), func(tx *Tx) error {
			return tx.exec("CREATE TABLE filler AS SELECT zeroblob(1000000) AS content")
		})
	}
	// SQLite reports its own limit the way it reports a full disk.
	if _, err := s.write.ExecContext(t.Context(), "PRAGMA max_page_count = 1"); err != nil {
		t.Fatal(err)
	}
	if err := write(); !errors.Is(err, ErrDiskFull) {
		t.Errorf("a write to a full disk got %v", err)
	}
	if _, err := s.write.ExecContext(t.Context(), "PRAGMA max_page_count = 100000"); err != nil {
		t.Fatal(err)
	}
	if err := write(); err != nil {
		t.Errorf("a write after the disk was full got %v", err)
	}
}

func TestWriteReportsEndedContext(t *testing.T) {
	s, err := Open(t.Context(), filepath.Join(t.TempDir(), "reecho.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	ctx, cancel := context.WithCancel(t.Context())
	err = s.Write(ctx, func(tx *Tx) error {
		cancel()
		// database/sql does this by itself soon after the context ends.
		_ = tx.tx.Rollback()
		return nil
	})
	if !errors.Is(err, context.Canceled) {
		t.Errorf("a write whose context ended got %v", err)
	}
}
