package store

import (
	"path/filepath"
	"testing"
)

// A newer binary beside an older server must not write into the older schema.
func TestRecordBackupLeavesOtherSchemaAlone(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	s, err := Open(t.Context(), path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	if _, err := s.write.ExecContext(t.Context(), "PRAGMA user_version = 1"); err != nil {
		t.Fatal(err)
	}
	if err := RecordBackup(t.Context(), path); err == nil {
		t.Error("recorded in a database of another schema")
	}
}
