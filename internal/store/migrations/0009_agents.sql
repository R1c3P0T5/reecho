-- An agent keeps its row after its end, because the changes that it made name it.
CREATE TABLE agents (
    id             TEXT    PRIMARY KEY CHECK (length(id) = 12),
    token_hash     BLOB    NOT NULL UNIQUE,
    team_id        TEXT    NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    user_id        TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name           TEXT    NOT NULL,
    read_only      INTEGER NOT NULL CHECK (read_only IN (0, 1)),
    -- NULL for every competition of the team.
    -- Without a foreign key, because deleting the competition must not widen the token.
    competition_id TEXT,
    created_at     INTEGER NOT NULL,
    expires_at     INTEGER,
    last_used_at   INTEGER,
    revoked_at     INTEGER
) STRICT;

CREATE INDEX agents_team ON agents (team_id, user_id);

-- NULL when the user acted without an agent.
ALTER TABLE events ADD COLUMN agent_id TEXT REFERENCES agents (id);
ALTER TABLE challenge_revisions ADD COLUMN agent_id TEXT REFERENCES agents (id);
ALTER TABLE claims ADD COLUMN agent_id TEXT REFERENCES agents (id);
ALTER TABLE finding_revisions ADD COLUMN agent_id TEXT REFERENCES agents (id);
ALTER TABLE finding_verdicts ADD COLUMN agent_id TEXT REFERENCES agents (id);
ALTER TABLE comments ADD COLUMN agent_id TEXT REFERENCES agents (id);

-- For the last event of each actor in a competition. An expiry is not an act of the one who claimed.
CREATE INDEX events_actor ON events (competition_id, user_id, agent_id, seq) WHERE type <> 'claim_expired';

-- An agent has claims of its own next to those of its owner.
DROP INDEX claims_active;
CREATE UNIQUE INDEX claims_active ON claims (challenge_id, user_id, coalesce(agent_id, '')) WHERE ended_at IS NULL;

-- Built again, because reading a column after the body reads the pages of the body too.
CREATE TABLE findings_with_agent (
    challenge_id      TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    number            INTEGER NOT NULL CHECK (number > 0),
    title             TEXT    NOT NULL,
    based_on          TEXT    NOT NULL CHECK (json_type(based_on) = 'array'),
    user_id           TEXT    NOT NULL REFERENCES users (id),
    agent_id          TEXT    REFERENCES agents (id),
    at                INTEGER NOT NULL,
    challenge_version INTEGER NOT NULL, -- the one that the finding was written for
    status            TEXT    NOT NULL CHECK (status IN ('open', 'confirmed', 'closed')),
    version           INTEGER NOT NULL,
    body              TEXT    NOT NULL,
    PRIMARY KEY (challenge_id, number)
) STRICT;
INSERT INTO findings_with_agent
    SELECT challenge_id, number, title, based_on, user_id, NULL, at, challenge_version, status, version, body FROM findings;
DROP TABLE findings;
ALTER TABLE findings_with_agent RENAME TO findings;
