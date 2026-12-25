package store

import (
	"errors"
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

// A backup from before the rename is inspected as it was made, and restoring it asks for the server key.
func TestInspectCountsCredentialsBeforeMigration(t *testing.T) {
	dir := t.TempDir()
	path, target := filepath.Join(dir, "reecho.db"), filepath.Join(dir, "copy.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_platform_names.sql")); err != nil {
		t.Fatal(err)
	}
	db, err := connect(path, 1, map[string][]string{})
	if err != nil {
		t.Fatal(err)
	}
	_, err = db.ExecContext(t.Context(), `
INSERT INTO teams (id, handle, name) VALUES ('team00000000', 'team', 'Team');
INSERT INTO competitions (id, team_id, handle, name) VALUES ('competition0', 'team00000000', 'ctf', 'CTF');
INSERT INTO ctfd_sources (competition_id, url, credential_kind, sealed_credential, account)
	VALUES ('competition0', 'https://ctf.example', 'token', x'00', 'reader');`)
	if err := errors.Join(err, db.Close()); err != nil {
		t.Fatal(err)
	}
	if err := Snapshot(t.Context(), path, target); err != nil {
		t.Fatal(err)
	}
	contents, err := Inspect(t.Context(), target)
	if err != nil {
		t.Fatal(err)
	}
	if contents.SealedCredentials != 1 {
		t.Errorf("the backup has %d sealed credentials, want 1", contents.SealedCredentials)
	}
}
