package store

import (
	"database/sql"
	"fmt"
	"io/fs"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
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

func TestCTFdMigrationKeepsRows(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_ctfd.sql")); err != nil {
		t.Fatal(err)
	}
	db, err := connect(path, 1, map[string][]string{"_foreign_keys": {"on"}})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	_, err = db.ExecContext(t.Context(), `
INSERT INTO users (id, name, password_hash, is_admin, password_change_required) VALUES ('user00000000', 'captain', '', 0, 0);
INSERT INTO teams (id, handle, name) VALUES ('team00000000', 'team', 'Team');
INSERT INTO agents (id, token_hash, team_id, user_id, name, read_only, created_at)
	VALUES ('agent0000000', x'00', 'team00000000', 'user00000000', 'laptop', 0, 1);
INSERT INTO competitions (id, team_id, handle, name) VALUES ('competition0', 'team00000000', 'ctf', 'CTF');
INSERT INTO challenges (id, competition_id, name, category, connection, state, state_since, state_note, version, description)
	VALUES ('challenge000', 'competition0', 'RSA', 'crypto', 'nc rsa.example 1', 'open', 1, '', 2, 'Factor it.');
INSERT INTO challenge_revisions (challenge_id, version, name, category, description, connection, changed, user_id, agent_id, at) VALUES
	('challenge000', 1, 'RSA?', 'misc', 'Factor.', 'nc old.example 1', '[]', 'user00000000', NULL, 1),
	('challenge000', 2, 'RSA', 'crypto', 'Factor it.', 'nc rsa.example 1', '["name"]', 'user00000000', 'agent0000000', 2);
INSERT INTO findings (challenge_id, number, title, based_on, user_id, at, challenge_version, status, version, body)
	VALUES ('challenge000', 1, 'Small primes', '[]', 'user00000000', 3, 1, 'open', 1, '');
INSERT INTO flags (id, challenge_id, number, text, based_on, user_id, agent_id, at, status) VALUES
	('flag00000000', 'challenge000', 1, 'EOF{primes}', '[1]', 'user00000000', 'agent0000000', 3, 'accepted'),
	('flag00000001', 'challenge000', 2, 'EOF{guess}', '[]', 'user00000000', NULL, 4, 'unsubmitted');
INSERT INTO flag_judgments (flag_id, number, status, note, user_id, at) VALUES
	('flag00000000', 1, 'rejected', 'Typo', 'user00000000', 4),
	('flag00000000', 2, 'unsubmitted', '', 'user00000000', 5),
	('flag00000000', 3, 'accepted', '', 'user00000000', 6);
INSERT INTO events (team_id, seq, type, user_id, agent_id, competition_id, challenge_id, data, at) VALUES
	('team00000000', 1, 'team_changed', 'user00000000', NULL, NULL, NULL, '{}', 1),
	('team00000000', 2, 'finding_added', 'user00000000', 'agent0000000', 'competition0', 'challenge000', '{"finding":1}', 3),
	('team00000000', 3, 'flag_judged', 'user00000000', NULL, 'competition0', 'challenge000',
		'{"flag":"flag00000000","from":"unsubmitted","to":"accepted"}', 6);`)
	if err != nil {
		t.Fatal(err)
	}
	queries := map[string]string{}
	before := map[string][][]any{}
	for _, table := range []string{"challenges", "challenge_revisions", "events", "findings", "flags", "flag_judgments"} {
		columns, _ := queryRows(t, db, "SELECT * FROM "+table)
		queries[table] = "SELECT " + strings.Join(columns, ", ") + " FROM " + table + " ORDER BY 1, 2"
		_, before[table] = queryRows(t, db, queries[table])
	}

	// A later migration drops the table assignments.
	_, indexes := queryRows(t, db, "SELECT name FROM sqlite_schema WHERE type = 'index' AND tbl_name != 'assignments'")

	if err := migrate(t.Context(), path, migrations); err != nil {
		t.Fatal(err)
	}
	_, indexesAfter := queryRows(t, db, "SELECT name FROM sqlite_schema WHERE type = 'index'")
	for _, index := range indexes {
		if !slices.ContainsFunc(indexesAfter, func(after []any) bool { return after[0] == index[0] }) {
			t.Errorf("the migration dropped the index %v", index[0])
		}
	}
	for table, query := range queries {
		if _, after := queryRows(t, db, query); !reflect.DeepEqual(after, before[table]) {
			t.Errorf("the migration changed %s from %v to %v", table, before[table], after)
		}
	}
}

func TestCTFdFileMigrationKeepsNames(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_ctfd_files.sql")); err != nil {
		t.Fatal(err)
	}
	db, err := connect(path, 1, map[string][]string{"_foreign_keys": {"on"}})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	_, err = db.ExecContext(t.Context(), `
INSERT INTO users (id, name, password_hash, is_admin, password_change_required) VALUES ('user00000000', 'captain', '', 0, 0);
INSERT INTO teams (id, handle, name) VALUES ('team00000000', 'team', 'Team');
INSERT INTO competitions (id, team_id, handle, name) VALUES ('competition0', 'team00000000', 'ctf', 'CTF');
INSERT INTO challenges (id, competition_id, name, category, connection, state, state_since, state_note, version, description, files)
	VALUES ('challenge000', 'competition0', 'RSA', 'crypto', '', 'open', 1, '', 2, '',
		'[{"name":"a.zip","path":"/files/1/a.zip"},{"name":"a.zip","path":"/files/2/a.zip"},{"name":"b.zip","path":"/files/3/b.zip"}]');
INSERT INTO challenge_revisions (challenge_id, version, name, category, description, connection, files, changed, user_id, at) VALUES
	('challenge000', 1, 'RSA', 'crypto', '', '', '[{"name":"old.zip","path":"/files/0/old.zip"},{"name":"b.zip","path":"/files/3/b.zip"}]',
		'[]', 'user00000000', 1),
	('challenge000', 2, 'RSA', 'crypto', '', '', '[{"name":"b.zip","path":"/files/3/b.zip"}]', '["files"]', 'user00000000', 2);
INSERT INTO attachments (id, challenge_id, source, name) VALUES ('attachment00', 'challenge000', 'challenge', 'b.zip');
INSERT INTO attachment_versions (attachment_id, version, sha256, size, user_id, at)
	VALUES ('attachment00', 1, '`+strings.Repeat("0", 64)+`', 1, 'user00000000', 2);
INSERT INTO challenge_revision_files VALUES ('challenge000', 2, 'attachment00', 1);`)
	if err != nil {
		t.Fatal(err)
	}
	if err := migrate(t.Context(), path, migrations); err != nil {
		t.Fatal(err)
	}

	_, files := queryRows(t, db, `SELECT coalesce(external_path, 'uploaded'), substr(name, 1, 5), not_stored_reason, removed
		FROM attachments ORDER BY 1`)
	want := [][]any{
		{"/files/0/old.zip", "old.z", "pending", int64(1)},
		{"/files/1/a.zip", "a.zip", "pending", int64(0)},
		{"/files/2/a.zip", "a.zip", "pending", int64(0)},
		{"/files/3/b.zip", "b.zip", nil, int64(0)},
	}
	if !reflect.DeepEqual(files, want) {
		t.Errorf("the migration made the files %v, want %v", files, want)
	}
	_, revisions := queryRows(t, db, `SELECT f.version, coalesce(a.external_path, 'uploaded'), f.attachment_version
		FROM challenge_revision_files f JOIN attachments a ON a.id = f.attachment_id ORDER BY 1, 2`)
	want = [][]any{
		{int64(1), "/files/0/old.zip", nil},
		{int64(1), "/files/3/b.zip", nil},
		{int64(2), "/files/3/b.zip", int64(1)},
	}
	if !reflect.DeepEqual(revisions, want) {
		t.Errorf("the revisions have the files %v, want %v", revisions, want)
	}
}

// The schema version counts the applied files, so a later file for a gap or a taken number can be skipped for ever.
func TestMigrationNumbersHaveNoGap(t *testing.T) {
	names, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		t.Fatal(err)
	}
	for i, name := range names {
		if want := fmt.Sprintf("migrations/%04d_", i+1); !strings.HasPrefix(name, want) {
			t.Fatalf("%s is in the place of %s*.sql", name, want)
		}
	}
}

func TestSessionMigrationKeepsLogins(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_session_details.sql")); err != nil {
		t.Fatal(err)
	}
	db, err := connect(path, 1, map[string][]string{"_foreign_keys": {"on"}})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	_, err = db.ExecContext(t.Context(), `
INSERT INTO users (id, name, password_hash, is_admin, password_change_required) VALUES ('user00000000', 'captain', '', 0, 0);
INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (x'01', 'user00000000', 3000000), (x'02', 'user00000000', 3000001);`)
	if err != nil {
		t.Fatal(err)
	}

	if err := migrate(t.Context(), path, migrations); err != nil {
		t.Fatal(err)
	}
	_, got := queryRows(t, db, `SELECT token_hash, user_id, created_at, expires_at FROM sessions
		WHERE length(id) = 12 AND id NOT GLOB '*[^a-z2-7]*' AND last_used_at IS NULL ORDER BY expires_at`)
	want := [][]any{
		{[]byte{1}, "user00000000", int64(408000), int64(3000000)},
		{[]byte{2}, "user00000000", int64(408001), int64(3000001)},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("the sessions became %v, want %v", got, want)
	}
}

// Events from before API tokens had the name would be left without a sentence and a subject.
func TestAPITokenMigrationRenamesEvents(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_api_tokens.sql")); err != nil {
		t.Fatal(err)
	}
	db, err := connect(path, 1, map[string][]string{})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	_, err = db.ExecContext(t.Context(), `
INSERT INTO teams (id, handle, name) VALUES ('team00000000', 'team', 'Team');
INSERT INTO events (team_id, seq, type, system, data, at) VALUES
('team00000000', 1, 'agent_added', 'ctfd', '{"agent":"agent0000000","name":"solver"}', 1),
('team00000000', 2, 'agent_revoked', 'ctfd', '{"agent":"agent0000000","name":"solver"}', 2),
('team00000000', 3, 'member_changed', 'ctfd', '{"name":"agent"}', 3);`)
	if err != nil {
		t.Fatal(err)
	}

	if err := migrate(t.Context(), path, migrations); err != nil {
		t.Fatal(err)
	}
	_, got := queryRows(t, db, "SELECT type, data FROM events ORDER BY seq")
	want := [][]any{
		{"token_added", `{"name":"solver","token":"agent0000000"}`},
		{"token_revoked", `{"name":"solver","token":"agent0000000"}`},
		{"member_changed", `{"name":"agent"}`},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("the events became %v, want %v", got, want)
	}
}

// migrationsBefore returns the migrations that come before the one whose name has the suffix.
func migrationsBefore(t *testing.T, suffix string) fstest.MapFS {
	t.Helper()
	names, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		t.Fatal(err)
	}
	files := fstest.MapFS{}
	for _, name := range names {
		if strings.HasSuffix(name, suffix) {
			return files
		}
		script, err := fs.ReadFile(migrations, name)
		if err != nil {
			t.Fatal(err)
		}
		files[name] = &fstest.MapFile{Data: script}
	}
	t.Fatalf("no migration has the suffix %s", suffix)
	return nil
}

func queryRows(t *testing.T, db *sql.DB, query string) (columns []string, values [][]any) {
	t.Helper()
	rows, err := db.QueryContext(t.Context(), query)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = rows.Close() }()
	if columns, err = rows.Columns(); err != nil {
		t.Fatal(err)
	}
	for rows.Next() {
		row, fields := make([]any, len(columns)), make([]any, len(columns))
		for i := range row {
			fields[i] = &row[i]
		}
		if err := rows.Scan(fields...); err != nil {
			t.Fatal(err)
		}
		values = append(values, row)
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return columns, values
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

func TestProfileLinkMigrationKeepsWebsites(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_profile_links.sql")); err != nil {
		t.Fatal(err)
	}
	db, err := connect(path, 1, map[string][]string{"_foreign_keys": {"on"}})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	_, err = db.ExecContext(t.Context(), `
INSERT INTO users (id, name, password_hash, is_admin, password_change_required, website) VALUES
	('user00000000', 'linked', '', 0, 0, 'https://example.com/a?q="b"&c=\d'),
	('user00000001', 'unlinked', '', 0, 0, '');`)
	if err != nil {
		t.Fatal(err)
	}
	if err := migrate(t.Context(), path, migrations); err != nil {
		t.Fatal(err)
	}

	_, links := queryRows(t, db, "SELECT u.name, l.value FROM users u LEFT JOIN json_each(u.links) l ORDER BY 1")
	want := [][]any{{"linked", `https://example.com/a?q="b"&c=\d`}, {"unlinked", nil}}
	if !reflect.DeepEqual(links, want) {
		t.Errorf("the migration made the links %v, want %v", links, want)
	}
}
