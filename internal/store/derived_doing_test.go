package store

import (
	"path/filepath"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestDoingMigrationKeepsWorkShown(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_derived_doing.sql")); err != nil {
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
INSERT INTO challenges (id, competition_id, name, category, connection, state, state_since, state_note, version, description)
	VALUES ('claimed00000', 'competition0', 'RSA', 'crypto', '', 'doing', 1, '', 1, ''),
		('idle00000000', 'competition0', 'ROP', 'pwn', '', 'doing', 1, '', 1, '');
INSERT INTO challenge_revisions (challenge_id, version, name, category, description, connection, changed, user_id, at) VALUES
	('claimed00000', 1, 'RSA', 'crypto', '', '', '[]', 'user00000000', 1),
	('idle00000000', 1, 'ROP', 'pwn', '', '', '[]', 'user00000000', 1);
INSERT INTO claims (id, challenge_id, user_id, note, minutes, started_at, expires_at, result)
	VALUES ('claim0000000', 'claimed00000', 'user00000000', '', 30, 2, 9999999999, '');`)
	if err != nil {
		t.Fatal(err)
	}

	if err := migrate(t.Context(), path, migrations); err != nil {
		t.Fatal(err)
	}
	_, got := queryRows(t, db, "SELECT state FROM challenges ORDER BY id")
	if got[0][0] != string(model.StateOpen) || got[1][0] != string(model.StateOpen) {
		t.Errorf("the stored states became %v", got)
	}
	s, err := Open(t.Context(), path)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = s.Close() }()
	err = s.Read(t.Context(), func(tx *Tx) error {
		var state model.ChallengeState
		query := "SELECT " + stateColumn + " FROM challenges h WHERE h.id = ?2"
		err := tx.row(query, tx.now.Unix(), "claimed00000").Scan(&state)
		if state != model.StateDoing {
			t.Errorf("the claimed challenge reads %q", state)
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
}
