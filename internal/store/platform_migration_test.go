package store

import (
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

// The migration moves every value by hand, and no later one can bring back what it loses.
func TestPlatformNamesMigrationKeepsData(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_platform_names.sql")); err != nil {
		t.Fatal(err)
	}
	db, err := connect(path, 1, map[string][]string{"_foreign_keys": {"on"}})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	hash := strings.Repeat("0", 64)
	_, err = db.ExecContext(t.Context(), `
INSERT INTO users (id, name, password_hash, is_admin, password_change_required) VALUES
	('user00000000', 'captain', '', 0, 0), ('user00000001', 'member', '', 0, 0);
INSERT INTO teams (id, handle, name) VALUES ('team00000000', 'team', 'Team');
INSERT INTO memberships (team_id, user_id, role) VALUES
	('team00000000', 'user00000000', 'captain'), ('team00000000', 'user00000001', 'member');
INSERT INTO agents (id, token_hash, team_id, user_id, name, read_only, created_at)
	VALUES ('agent0000000', x'00', 'team00000000', 'user00000000', 'laptop', 0, 0);
INSERT INTO competitions (id, team_id, handle, name) VALUES ('competition0', 'team00000000', 'ctf', 'CTF');
INSERT INTO ctfd_sources (competition_id, url, credential_kind, sealed_credential, account, interval_minutes,
	last_success_at, last_failure_at, last_failure, failures, next_sync_at, files_missing_since, unannounced_challenges)
	VALUES ('competition0', 'https://ctf.example', 'session', x'0102', 'reader', 7, 11, 12, 'forbidden', 2, 13, 14, 3);
INSERT INTO challenges (id, competition_id, name, category, connection, state, state_since, state_note, version, description,
	ctfd_id, ctfd_solved, ctfd_locked, ctfd_missing_since, ctfd_previous_url, ctfd_previous_id, hints) VALUES
	('challenge000', 'competition0', 'RSA', 'crypto', '', 'solved', 1, '', 2, 'Factor it.', 10, 1, 0, NULL, NULL, NULL,
		'[{"id":2,"title":"Size","cost":50,"content":"<b>小</b> \"p\""},{"id":10,"title":"Offset","cost":0,"content":null}]'),
	('challenge001', 'competition0', 'Pwn', 'pwn', '', 'open', 1, '', 1, '', NULL, 1, 0, NULL, 'https://old.example', 7, '[]'),
	('challenge002', 'competition0', 'Web', 'web', '', 'open', 1, '', 1, '', 2, 0, 1, 15, NULL, NULL, '[]');
INSERT INTO challenge_revisions (challenge_id, version, name, category, author, description, connection, hints, changed,
	user_id, system, at) VALUES
	('challenge000', 1, 'RSA', 'crypto', 'alice', 'Factor.', '', '[]', '[]', NULL, 'ctfd', 1),
	('challenge000', 2, 'RSA', 'crypto', 'bob', 'Factor it.', 'nc rsa.example 1',
		'[{"id":2,"title":"Size","cost":50,"content":null},{"id":10,"title":"Offset","cost":0,"content":null}]',
		'["description"]', 'user00000000', NULL, 2);
INSERT INTO attachments (id, challenge_id, source, name, ctfd_path, ctfd_etag, not_stored_reason, ctfd_failures, ctfd_retry_at, removed)
	VALUES ('attachment00', 'challenge000', 'challenge', 'a.zip', '/files/1/a.zip', 'tag', 'download_failed', 4, 16, 1);
INSERT INTO attachment_versions (attachment_id, version, sha256, size, user_id, agent_id, system, at) VALUES
	('attachment00', 1, '`+hash+`', 5, NULL, NULL, 'ctfd', 3),
	('attachment00', 2, '`+hash+`', 6, 'user00000000', 'agent0000000', NULL, 4);
INSERT INTO challenge_revision_files VALUES ('challenge000', 2, 'attachment00', 1);
INSERT INTO ctfd_solves (challenge_id, account_id, account, solved_at) VALUES
	('challenge000', 31, 'Night Owl', 17), ('challenge001', 4, 'solo', NULL);
INSERT INTO ctfd_account_members (competition_id, account_id, account, team_id, user_id, is_chosen)
	VALUES ('competition0', 31, 'Night Owl', 'team00000000', 'user00000001', 1);
INSERT INTO events (team_id, seq, type, user_id, system, competition_id, challenge_id, data, at) VALUES
	('team00000000', 1, 'ctfd_source_changed', 'user00000000', NULL, 'competition0', NULL, '{"change":"set"}', 1),
	('team00000000', 2, 'ctfd_sync_requested', 'user00000000', NULL, 'competition0', NULL, '{}', 2),
	('team00000000', 3, 'ctfd_account_changed', 'user00000000', NULL, 'competition0', NULL, '{"account":"Night Owl"}', 3),
	('team00000000', 4, 'challenge_linked', NULL, 'ctfd', 'competition0', 'challenge000', '{"ctfd_id":10}', 4),
	('team00000000', 5, 'challenge_unlinked', NULL, 'ctfd', 'competition0', 'challenge001', '{"ctfd_id":7}', 5),
	('team00000000', 6, 'hints_unlocked', NULL, 'ctfd', 'competition0', 'challenge000', '{"hints":[2,10]}', 6),
	('team00000000', 7, 'challenge_updated', NULL, 'ctfd', 'competition0', 'challenge002',
		'{"changed":{"locked":{"from":false,"to":true},"missing_on_ctfd":{"from":false,"to":true}},"version":1}', 7),
	('team00000000', 8, 'challenge_updated', NULL, 'ctfd', 'competition0', 'challenge002',
		'{"changed":{"name":{"from":"ctfd","to":"Web"}},"version":1}', 8);
INSERT INTO notifications (user_id, number, team_id, seq, replace_key, read_at)
	VALUES ('user00000001', 1, 'team00000000', 7, 'challenge_updated challenge002', NULL);`)
	if err != nil {
		t.Fatal(err)
	}
	const indexNames = "SELECT name FROM sqlite_schema WHERE type = 'index' AND sql IS NOT NULL"
	_, indexesBefore := queryRows(t, db, indexNames)

	if err := migrate(t.Context(), path, migrations); err != nil {
		t.Fatal(err)
	}

	want := map[string][][]any{
		`SELECT competition_id, kind, url, credential_kind, sealed_credential, account, interval_minutes, last_success_at,
			last_failure_at, last_failure, failures, next_sync_at, files_missing_since, unannounced_challenges
			FROM platform_connections`: {
			{
				"competition0", "ctfd", "https://ctf.example", "session",
				[]byte{1, 2},
				"reader", int64(7), int64(11),
				int64(12), "forbidden", int64(2), int64(13), int64(14), int64(3),
			},
		},
		`SELECT id, external_id, solved_on_platform, locked, missing_on_platform_since, previous_platform_url,
			previous_external_id, hints FROM challenges ORDER BY id`: {
			{
				"challenge000", "10", int64(1), int64(0), nil, nil, nil,
				`[{"id":"2","title":"Size","cost":50,"content":"<b>小</b> \"p\""},{"id":"10","title":"Offset","cost":0,"content":null}]`,
			},
			{"challenge001", nil, int64(1), int64(0), nil, "https://old.example", "7", "[]"},
			{"challenge002", "2", int64(0), int64(1), int64(15), nil, nil, "[]"},
		},
		`SELECT version, author, description, connection, hints, changed, user_id, system, at
			FROM challenge_revisions ORDER BY version`: {
			{int64(1), "alice", "Factor.", "", "[]", "[]", nil, "sync", int64(1)},
			{
				int64(2), "bob", "Factor it.", "nc rsa.example 1",
				`[{"id":"2","title":"Size","cost":50,"content":null},{"id":"10","title":"Offset","cost":0,"content":null}]`,
				`["description"]`, "user00000000", nil, int64(2),
			},
		},
		`SELECT external_path, external_etag, not_stored_reason, download_failures, download_retry_at, removed
			FROM attachments`: {
			{"/files/1/a.zip", "tag", "download_failed", int64(4), int64(16), int64(1)},
		},
		`SELECT version, sha256, size, user_id, agent_id, system, at FROM attachment_versions ORDER BY version`: {
			{int64(1), hash, int64(5), nil, nil, "sync", int64(3)},
			{int64(2), hash, int64(6), "user00000000", "agent0000000", nil, int64(4)},
		},
		`SELECT * FROM challenge_revision_files`: {{"challenge000", int64(2), "attachment00", int64(1)}},
		`SELECT challenge_id, account_id, account, solved_at FROM platform_solves ORDER BY 1`: {
			{"challenge000", "31", "Night Owl", int64(17)},
			{"challenge001", "4", "solo", nil},
		},
		`SELECT competition_id, account_id, account, team_id, user_id, is_chosen FROM platform_account_members`: {
			{"competition0", "31", "Night Owl", "team00000000", "user00000001", int64(1)},
		},
		`SELECT seq, type, user_id, system, challenge_id, data, at FROM events ORDER BY seq`: {
			{int64(1), "platform_connection_changed", "user00000000", nil, nil, `{"change":"set","kind":"ctfd"}`, int64(1)},
			{int64(2), "platform_sync_requested", "user00000000", nil, nil, `{}`, int64(2)},
			{int64(3), "platform_account_changed", "user00000000", nil, nil, `{"account":"Night Owl"}`, int64(3)},
			{int64(4), "challenge_linked", nil, "sync", "challenge000", `{"external_id":"10"}`, int64(4)},
			{int64(5), "challenge_unlinked", nil, "sync", "challenge001", `{"external_id":"7"}`, int64(5)},
			{int64(6), "hints_unlocked", nil, "sync", "challenge000", `{"hints":["2","10"]}`, int64(6)},
			{
				int64(7), "challenge_updated", nil, "sync", "challenge002",
				`{"changed":{"locked":{"from":false,"to":true},"missing_on_platform":{"from":false,"to":true}},"version":1}`, int64(7),
			},
			{
				int64(8), "challenge_updated", nil, "sync", "challenge002",
				`{"changed":{"name":{"from":"ctfd","to":"Web"}},"version":1}`, int64(8),
			},
		},
		`SELECT user_id, number, team_id, seq, replace_key, read_at FROM notifications`: {
			{"user00000001", int64(1), "team00000000", int64(7), "challenge_updated challenge002", nil},
		},
	}
	for query, rows := range want {
		if _, got := queryRows(t, db, query); !reflect.DeepEqual(got, rows) {
			t.Errorf("%s\ngot  %v\nwant %v", query, got, rows)
		}
	}

	renamed := map[string]string{
		"ctfd_sources_due":            "platform_connections_due",
		"challenges_ctfd":             "challenges_external_id",
		"challenges_ctfd_previous":    "challenges_previous_external_id",
		"attachments_ctfd":            "attachments_external_path",
		"ctfd_account_members_member": "platform_account_members_member",
	}
	wantIndexes := map[any]bool{}
	for _, index := range indexesBefore {
		name := index[0].(string)
		if to, ok := renamed[name]; ok {
			name = to
		}
		wantIndexes[name] = true
	}
	_, indexesAfter := queryRows(t, db, indexNames)
	gotIndexes := map[any]bool{}
	for _, index := range indexesAfter {
		gotIndexes[index[0]] = true
	}
	// Later migrations add others.
	for name := range wantIndexes {
		if !gotIndexes[name] {
			t.Errorf("the index %v is gone", name)
		}
	}
	_, named := queryRows(t, db, "SELECT name FROM sqlite_schema WHERE instr(lower(sql), 'ctfd')")
	if len(named) > 0 {
		t.Errorf("the schema still says CTFd in %v", named)
	}
}

func TestPlatformAnnouncementsMigrationKeepsLinks(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	if err := migrate(t.Context(), path, migrationsBefore(t, "_platform_announcements.sql")); err != nil {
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
	VALUES ('challenge000', 'competition0', 'RSA', 'crypto', '', 'open', 1, '', 1, '');
INSERT INTO announcements (id, competition_id, title, text, user_id, published_at, version)
	VALUES ('announcement', 'competition0', 'Down', 'RSA restarts.', 'user00000000', 7, 3);
INSERT INTO announcement_challenges VALUES ('announcement', 'challenge000');`)
	if err != nil {
		t.Fatal(err)
	}
	if err := migrate(t.Context(), path, migrations); err != nil {
		t.Fatal(err)
	}
	_, got := queryRows(t, db, `SELECT title, text, user_id, system, published_at, version, is_managed, challenge_id
		FROM announcements JOIN announcement_challenges ON announcement_id = id`)
	want := [][]any{{"Down", "RSA restarts.", "user00000000", nil, int64(7), int64(3), int64(0), "challenge000"}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("the migration left %v, want %v", got, want)
	}
}
