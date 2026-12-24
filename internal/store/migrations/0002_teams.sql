CREATE TABLE teams (
    id     TEXT PRIMARY KEY CHECK (length(id) = 12),
    handle TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name   TEXT NOT NULL
) STRICT;

CREATE TABLE memberships (
    team_id    TEXT    NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    user_id    TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role       TEXT    NOT NULL CHECK (role IN ('captain', 'member')),
    invited_by TEXT    REFERENCES users (id), -- NULL for the creator of the team
    PRIMARY KEY (team_id, user_id)
) STRICT, WITHOUT ROWID;

CREATE INDEX memberships_user ON memberships (user_id);

CREATE TABLE invites (
    id         TEXT    PRIMARY KEY CHECK (length(id) = 12),
    token_hash BLOB    NOT NULL UNIQUE,
    team_id    TEXT    NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    created_by TEXT    NOT NULL REFERENCES users (id),
    name       TEXT    NOT NULL,
    expires_at INTEGER NOT NULL,
    uses_left  INTEGER NOT NULL CHECK (uses_left > 0)
) STRICT;

CREATE INDEX invites_team ON invites (team_id);

CREATE TABLE competitions (
    id        TEXT    PRIMARY KEY CHECK (length(id) = 12),
    team_id   TEXT    NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    handle    TEXT    NOT NULL COLLATE NOCASE,
    name      TEXT    NOT NULL,
    starts_at INTEGER,
    ends_at   INTEGER,
    UNIQUE (team_id, handle),
    CHECK (ends_at > starts_at)
) STRICT;
