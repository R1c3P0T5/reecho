-- Every version of the writeup of a challenge. The one with the highest number is the current one.
CREATE TABLE writeup_versions (
    challenge_id TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    version      INTEGER NOT NULL CHECK (version > 0),
    text         TEXT    NOT NULL,
    user_id      TEXT    NOT NULL REFERENCES users (id),
    agent_id     TEXT    REFERENCES agents (id),
    at           INTEGER NOT NULL,
    PRIMARY KEY (challenge_id, version)
) STRICT;
