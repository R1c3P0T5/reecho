-- The member who marked a writeup as complete. Reopening the writeup deletes the mark.
CREATE TABLE writeup_completions (
    challenge_id TEXT    NOT NULL PRIMARY KEY REFERENCES challenges (id) ON DELETE CASCADE,
    user_id      TEXT    NOT NULL REFERENCES users (id),
    at           INTEGER NOT NULL
) STRICT, WITHOUT ROWID;
