CREATE TABLE challenges (
    id             TEXT    PRIMARY KEY CHECK (length(id) = 12),
    competition_id TEXT    NOT NULL REFERENCES competitions (id) ON DELETE CASCADE,
    name           TEXT    NOT NULL,
    category       TEXT    NOT NULL,
    points         INTEGER,
    connection     TEXT    NOT NULL,
    state          TEXT    NOT NULL CHECK (state IN ('open', 'doing', 'stuck', 'review', 'solved', 'closed')),
    state_since    INTEGER NOT NULL,
    state_note     TEXT    NOT NULL,
    version        INTEGER NOT NULL,
    description    TEXT    NOT NULL,
    CHECK (state <> 'closed' OR state_note <> '')
) STRICT;

CREATE INDEX challenges_competition ON challenges (competition_id, state);

CREATE TABLE challenge_revisions (
    challenge_id TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    version      INTEGER NOT NULL,
    name         TEXT    NOT NULL,
    category     TEXT    NOT NULL,
    description  TEXT    NOT NULL,
    connection   TEXT    NOT NULL,
    changed      TEXT    NOT NULL CHECK (json_type(changed) = 'array'),
    user_id      TEXT    NOT NULL REFERENCES users (id),
    at           INTEGER NOT NULL,
    PRIMARY KEY (challenge_id, version)
) STRICT;

CREATE TABLE assignments (
    challenge_id TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    user_id      TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    PRIMARY KEY (challenge_id, user_id)
) STRICT, WITHOUT ROWID;

CREATE INDEX assignments_user ON assignments (user_id);

-- Events outlive their competition and challenge, so those columns have no foreign key.
CREATE TABLE events (
    team_id        TEXT    NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    seq            INTEGER NOT NULL,
    type           TEXT    NOT NULL,
    user_id        TEXT    NOT NULL REFERENCES users (id),
    competition_id TEXT,
    challenge_id   TEXT,
    data           TEXT    NOT NULL CHECK (json_type(data) = 'object'),
    at             INTEGER NOT NULL,
    PRIMARY KEY (team_id, seq)
) STRICT, WITHOUT ROWID;

CREATE INDEX events_challenge ON events (challenge_id, seq);
