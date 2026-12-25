package store

import (
	"path/filepath"
	"testing"
)

// The program of a newer version takes the backup before an upgrade, so it must leave the schema alone.
func TestSnapshotDoesNotMigrate(t *testing.T) {
	dir := t.TempDir()
	path, target := filepath.Join(dir, "reecho.db"), filepath.Join(dir, "copy.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_ctfd.sql")); err != nil {
		t.Fatal(err)
	}
	if err := Snapshot(t.Context(), path, target); err != nil {
		t.Fatal(err)
	}
	for _, file := range []string{path, target} {
		db, err := connect(file, 1, map[string][]string{})
		if err != nil {
			t.Fatal(err)
		}
		_, versions := queryRows(t, db, "PRAGMA user_version")
		if err := db.Close(); err != nil {
			t.Fatal(err)
		}
		if versions[0][0] != int64(11) {
			t.Errorf("%s has schema version %v, want 11", filepath.Base(file), versions[0][0])
		}
	}
	if _, err := Inspect(t.Context(), target); err != nil {
		t.Error(err)
	}
}
