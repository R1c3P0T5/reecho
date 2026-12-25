-- Built again, because a NOT NULL or UNIQUE column cannot be added to existing rows.
CREATE TABLE sessions_with_details (
    token_hash   BLOB    PRIMARY KEY,
    -- Names the session without telling anything about its token.
    id           TEXT    NOT NULL UNIQUE CHECK (length(id) = 12),
    user_id      TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- Both empty when the User-Agent of the login names none that is known.
    browser      TEXT    NOT NULL,
    system       TEXT    NOT NULL,
    address      TEXT,
    created_at   INTEGER NOT NULL,
    -- NULL until the first use of a session from an older schema.
    last_used_at INTEGER,
    expires_at   INTEGER NOT NULL
) STRICT;

-- Every session so far has lasted 30 days from its login.
-- The digits that no other ID has become letters that hexadecimal lacks.
INSERT INTO sessions_with_details
    SELECT token_hash, replace(replace(replace(replace(lower(hex(randomblob(6))), '0', 'g'), '1', 'h'), '8', 'i'), '9', 'j'),
        user_id, '', '', NULL, expires_at - 2592000, NULL, expires_at
    FROM sessions;
DROP TABLE sessions;
ALTER TABLE sessions_with_details RENAME TO sessions;

CREATE INDEX sessions_user ON sessions (user_id);
