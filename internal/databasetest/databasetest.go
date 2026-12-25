// Package databasetest gives a test a migrated database without running the migrations again.
package databasetest

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/store"
)

var empty = sync.OnceValues(func() ([]byte, error) {
	directory, err := os.MkdirTemp("", "reecho-empty-database-*")
	if err != nil {
		return nil, err
	}
	defer func() { _ = os.RemoveAll(directory) }()

	path := filepath.Join(directory, "reecho.db")
	s, err := store.Open(context.Background(), path)
	if err != nil {
		return nil, err
	}
	if err := s.Close(); err != nil {
		return nil, err
	}
	// Without a -wal file the database file alone holds the schema.
	if _, err := os.Stat(path + "-wal"); err == nil {
		return nil, errors.New("the closed database kept its -wal file")
	}
	return os.ReadFile(path) //nolint:gosec // a file of this function
})

// Create writes an empty database at path and leaves a database that is there already.
func Create(t testing.TB, path string) {
	t.Helper()
	content, err := empty()
	if err != nil {
		t.Fatal(err)
	}
	file, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600) //nolint:gosec // the test chooses the path
	if errors.Is(err, fs.ErrExist) {
		return
	}
	if err != nil {
		t.Fatal(err)
	}
	_, err = file.Write(content)
	if err := errors.Join(err, file.Close()); err != nil {
		t.Fatal(err)
	}
}
