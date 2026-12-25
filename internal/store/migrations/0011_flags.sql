CREATE TABLE flags (
    id           TEXT    PRIMARY KEY CHECK (length(id) = 12),
    challenge_id TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    number       INTEGER NOT NULL,
    text         TEXT    NOT NULL,
    based_on     TEXT    NOT NULL CHECK (json_type(based_on) = 'array'),
    user_id      TEXT    NOT NULL REFERENCES users (id),
    agent_id     TEXT    REFERENCES agents (id),
    at           INTEGER NOT NULL,
    status       TEXT    NOT NULL CHECK (status IN ('unsubmitted', 'accepted', 'rejected')),
    UNIQUE (challenge_id, number),
    UNIQUE (challenge_id, text)
) STRICT;

-- Every change of a status, back to unsubmitted included. Without an agent, because only people judge.
CREATE TABLE flag_judgments (
    flag_id TEXT    NOT NULL REFERENCES flags (id) ON DELETE CASCADE,
    number  INTEGER NOT NULL,
    status  TEXT    NOT NULL CHECK (status IN ('unsubmitted', 'accepted', 'rejected')),
    note    TEXT    NOT NULL,
    user_id TEXT    NOT NULL REFERENCES users (id),
    at      INTEGER NOT NULL,
    PRIMARY KEY (flag_id, number)
) STRICT;
