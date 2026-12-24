CREATE TABLE claims (
    id           TEXT    PRIMARY KEY CHECK (length(id) = 12),
    challenge_id TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    user_id      TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    note         TEXT    NOT NULL,
    minutes      INTEGER NOT NULL,
    started_at   INTEGER NOT NULL,
    expires_at   INTEGER NOT NULL,
    ended_at     INTEGER,
    end_reason   TEXT    CHECK (end_reason IN ('released', 'expired', 'solved', 'closed', 'left')),
    result       TEXT    NOT NULL,
    CHECK ((ended_at IS NULL) = (end_reason IS NULL))
) STRICT;

CREATE INDEX claims_challenge ON claims (challenge_id, expires_at);

-- A claim past its time holds this place until a write ends it, which a new claim on its challenge does first.
CREATE UNIQUE INDEX claims_active ON claims (challenge_id, user_id) WHERE ended_at IS NULL;

CREATE INDEX claims_user ON claims (user_id);

-- Every write looks for the claims past their time.
CREATE INDEX claims_expiring ON claims (expires_at) WHERE ended_at IS NULL;
