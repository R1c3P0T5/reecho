package store

import (
	"path/filepath"
	"testing"
	"testing/fstest"
)

const familySchema = `
CREATE TABLE parent (id INTEGER PRIMARY KEY);
CREATE TABLE child (parent_id INTEGER NOT NULL REFERENCES parent (id) ON DELETE CASCADE);
INSERT INTO parent VALUES (1);
INSERT INTO child VALUES (1);`

func migrationFiles(scripts ...string) fstest.MapFS {
	files := fstest.MapFS{}
	for i, script := range scripts {
		files["migrations/"+string(rune('1'+i))+".sql"] = &fstest.MapFile{Data: []byte(script)}
	}
	return files
}

func TestMigrateKeepsChildRows(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	rebuildParent := `
CREATE TABLE new_parent (id INTEGER PRIMARY KEY, name TEXT);
INSERT INTO new_parent (id) SELECT id FROM parent;
DROP TABLE parent;
ALTER TABLE new_parent RENAME TO parent;`
	for _, files := range []fstest.MapFS{migrationFiles(familySchema), migrationFiles(familySchema, rebuildParent)} {
		if err := migrate(t.Context(), path, files); err != nil {
			t.Fatal(err)
		}
	}
	if got := countChildren(t, path); got != 1 {
		t.Errorf("%d child rows left, want 1", got)
	}
}

func TestMigrateRefusesBrokenForeignKeys(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationFiles(familySchema)); err != nil {
		t.Fatal(err)
	}
	if err := migrate(t.Context(), path, migrationFiles(familySchema, "DELETE FROM parent;")); err == nil {
		t.Error("migration left a child without its parent")
	}
}

func TestOpenRefusesNewerDatabase(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	s, err := Open(t.Context(), path)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.Write(t.Context(), func(tx *Tx) error { return tx.exec("PRAGMA user_version = 999") }); err != nil {
		t.Fatal(err)
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}

	if s, err := Open(t.Context(), path); err == nil {
		_ = s.Close()
		t.Error("opened a database from a newer binary")
	}
}

func countChildren(t *testing.T, path string) int {
	t.Helper()
	db, err := connect(path, 1, map[string][]string{})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	var count int
	if err := db.QueryRowContext(t.Context(), "SELECT count(*) FROM child").Scan(&count); err != nil {
		t.Fatal(err)
	}
	return count
}
