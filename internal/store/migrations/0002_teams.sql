CREATE TABLE teams (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT    NOT NULL
) STRICT;

CREATE TABLE memberships (
    team_id    INTEGER NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role       TEXT    NOT NULL CHECK (role IN ('captain', 'member')),
    invited_by INTEGER REFERENCES users (id), -- NULL for the creator of the team
    PRIMARY KEY (team_id, user_id)
) STRICT;

CREATE INDEX memberships_user ON memberships (user_id);

CREATE TABLE invites (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    token_hash BLOB    NOT NULL UNIQUE,
    team_id    INTEGER NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    created_by INTEGER NOT NULL REFERENCES users (id),
    name       TEXT    NOT NULL,
    expires_at INTEGER NOT NULL,
    uses_left  INTEGER NOT NULL CHECK (uses_left > 0)
) STRICT;

CREATE INDEX invites_team ON invites (team_id);

CREATE TABLE competitions (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id   INTEGER NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    name      TEXT    NOT NULL,
    starts_at INTEGER,
    ends_at   INTEGER,
    CHECK (ends_at > starts_at)
) STRICT;

CREATE INDEX competitions_team ON competitions (team_id);
