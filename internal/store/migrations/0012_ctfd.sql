-- next_sync_at is NULL while only a new credential or a manual sync can help.
CREATE TABLE ctfd_sources (
    competition_id    TEXT    PRIMARY KEY REFERENCES competitions (id) ON DELETE CASCADE,
    url               TEXT    NOT NULL,
    credential_kind   TEXT    NOT NULL CHECK (credential_kind IN ('token', 'session')),
    sealed_credential BLOB    NOT NULL,
    account           TEXT    NOT NULL,
    interval_minutes  INTEGER NOT NULL DEFAULT 5 CHECK (interval_minutes BETWEEN 1 AND 60),
    last_success_at   INTEGER,
    last_failure_at   INTEGER,
    last_failure      TEXT,
    failures          INTEGER NOT NULL DEFAULT 0,
    next_sync_at      INTEGER,
    CHECK ((last_failure_at IS NULL) = (last_failure IS NULL))
) STRICT;

CREATE INDEX ctfd_sources_due ON ctfd_sources (next_sync_at);

-- A challenge with a ctfd_id is managed by CTFd.
ALTER TABLE challenges ADD COLUMN ctfd_id INTEGER;
ALTER TABLE challenges ADD COLUMN ctfd_solved INTEGER NOT NULL DEFAULT 0;
ALTER TABLE challenges ADD COLUMN ctfd_locked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE challenges ADD COLUMN ctfd_missing_since INTEGER;
-- The address and ID that a challenge of the team had on the CTFd that last managed it.
-- With them a sync from that CTFd links the challenge again, and ctfd_solved and the hints still count.
ALTER TABLE challenges ADD COLUMN ctfd_previous_url TEXT;
ALTER TABLE challenges ADD COLUMN ctfd_previous_id INTEGER;
ALTER TABLE challenges ADD COLUMN hints TEXT NOT NULL DEFAULT '[]' CHECK (json_type(hints) = 'array');
ALTER TABLE challenges ADD COLUMN files TEXT NOT NULL DEFAULT '[]' CHECK (json_type(files) = 'array');

CREATE UNIQUE INDEX challenges_ctfd ON challenges (competition_id, ctfd_id) WHERE ctfd_id IS NOT NULL;
CREATE UNIQUE INDEX challenges_ctfd_previous ON challenges (competition_id, ctfd_previous_id)
    WHERE ctfd_previous_id IS NOT NULL;

-- A sync writes revisions and events as a system, without a user.
CREATE TABLE new_challenge_revisions (
    challenge_id TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    version      INTEGER NOT NULL,
    name         TEXT    NOT NULL,
    category     TEXT    NOT NULL,
    description  TEXT    NOT NULL,
    connection   TEXT    NOT NULL,
    hints        TEXT    NOT NULL DEFAULT '[]' CHECK (json_type(hints) = 'array'),
    files        TEXT    NOT NULL DEFAULT '[]' CHECK (json_type(files) = 'array'),
    changed      TEXT    NOT NULL CHECK (json_type(changed) = 'array'),
    user_id      TEXT    REFERENCES users (id),
    agent_id     TEXT    REFERENCES agents (id),
    system       TEXT    CHECK (system = 'ctfd'),
    at           INTEGER NOT NULL,
    PRIMARY KEY (challenge_id, version),
    CHECK ((user_id IS NULL) <> (system IS NULL)),
    CHECK (agent_id IS NULL OR user_id IS NOT NULL)
) STRICT;

INSERT INTO new_challenge_revisions (challenge_id, version, name, category, description, connection, changed, user_id, agent_id, at)
SELECT challenge_id, version, name, category, description, connection, changed, user_id, agent_id, at FROM challenge_revisions;
DROP TABLE challenge_revisions;
ALTER TABLE new_challenge_revisions RENAME TO challenge_revisions;

CREATE TABLE new_events (
    team_id        TEXT    NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    seq            INTEGER NOT NULL,
    type           TEXT    NOT NULL,
    user_id        TEXT    REFERENCES users (id),
    agent_id       TEXT    REFERENCES agents (id),
    system         TEXT    CHECK (system = 'ctfd'),
    competition_id TEXT,
    challenge_id   TEXT,
    data           TEXT    NOT NULL CHECK (json_type(data) = 'object'),
    at             INTEGER NOT NULL,
    PRIMARY KEY (team_id, seq),
    CHECK ((user_id IS NULL) <> (system IS NULL)),
    CHECK (agent_id IS NULL OR user_id IS NOT NULL)
) STRICT, WITHOUT ROWID;

INSERT INTO new_events (team_id, seq, type, user_id, agent_id, competition_id, challenge_id, data, at)
SELECT team_id, seq, type, user_id, agent_id, competition_id, challenge_id, data, at FROM events;
DROP TABLE events;
ALTER TABLE new_events RENAME TO events;

CREATE INDEX events_challenge ON events (challenge_id, seq);
CREATE INDEX events_actor ON events (competition_id, user_id, agent_id, seq) WHERE type <> 'claim_expired';
