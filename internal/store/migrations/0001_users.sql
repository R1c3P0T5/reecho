CREATE TABLE users (
    id                       INTEGER PRIMARY KEY AUTOINCREMENT,
    name                     TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    password_hash            TEXT    NOT NULL,
    password_change_required INTEGER NOT NULL CHECK (password_change_required IN (0, 1)),
    is_admin                 INTEGER NOT NULL CHECK (is_admin IN (0, 1))
) STRICT;

CREATE TABLE sessions (
    token_hash BLOB    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
) STRICT;

CREATE INDEX sessions_user ON sessions (user_id);
