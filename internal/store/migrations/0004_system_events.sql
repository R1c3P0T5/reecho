CREATE TABLE system_events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    type       TEXT    NOT NULL,
    -- NULL for a command on the server and for a failed login without a session.
    actor_id   TEXT    REFERENCES users (id),
    -- NULL for a login with an unknown name.
    subject_id TEXT    REFERENCES users (id),
    -- NULL unless an invite created the account.
    invited_by TEXT    REFERENCES users (id),
    address    TEXT,
    at         INTEGER NOT NULL
) STRICT;

CREATE INDEX system_events_address ON system_events (at) WHERE address IS NOT NULL;
