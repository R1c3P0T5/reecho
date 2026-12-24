CREATE TABLE findings (
    challenge_id      TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    number            INTEGER NOT NULL CHECK (number > 0),
    title             TEXT    NOT NULL,
    based_on          TEXT    NOT NULL CHECK (json_type(based_on) = 'array'),
    user_id           TEXT    NOT NULL REFERENCES users (id),
    at                INTEGER NOT NULL,
    challenge_version INTEGER NOT NULL, -- the one that the finding was written for
    status            TEXT    NOT NULL CHECK (status IN ('open', 'confirmed', 'closed')),
    version           INTEGER NOT NULL,
    body              TEXT    NOT NULL, -- last, so that reading the other columns skips its pages
    PRIMARY KEY (challenge_id, number)
) STRICT;

-- A revision keeps the content that an edit replaced, with the user and time of that edit.
CREATE TABLE finding_revisions (
    challenge_id TEXT    NOT NULL,
    finding      INTEGER NOT NULL,
    version      INTEGER NOT NULL,
    title        TEXT    NOT NULL,
    body         TEXT    NOT NULL,
    based_on     TEXT    NOT NULL,
    user_id      TEXT    NOT NULL REFERENCES users (id),
    at           INTEGER NOT NULL,
    PRIMARY KEY (challenge_id, finding, version),
    FOREIGN KEY (challenge_id, finding) REFERENCES findings (challenge_id, number) ON DELETE CASCADE
) STRICT;

-- The version is the one that the verdict gave the finding.
CREATE TABLE finding_verdicts (
    challenge_id TEXT    NOT NULL,
    finding      INTEGER NOT NULL,
    version      INTEGER NOT NULL,
    status       TEXT    NOT NULL CHECK (status IN ('open', 'confirmed', 'closed')),
    reason       TEXT    CHECK (reason IN ('dead_end', 'invalid', 'duplicate')),
    duplicate_of INTEGER,
    note         TEXT    NOT NULL,
    user_id      TEXT    NOT NULL REFERENCES users (id),
    at           INTEGER NOT NULL,
    undone_at    INTEGER, -- by its user; the verdict then counts for nothing
    PRIMARY KEY (challenge_id, finding, version),
    FOREIGN KEY (challenge_id, finding) REFERENCES findings (challenge_id, number) ON DELETE CASCADE,
    CHECK ((status = 'closed') = (reason IS NOT NULL)),
    CHECK ((reason IS 'duplicate') = (duplicate_of IS NOT NULL))
) STRICT;

-- The number orders the comments, because two can have the same time.
CREATE TABLE comments (
    id           TEXT    PRIMARY KEY CHECK (length(id) = 12),
    challenge_id TEXT    NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    number       INTEGER NOT NULL,
    finding      INTEGER, -- NULL for a comment on the challenge
    text         TEXT    NOT NULL,
    user_id      TEXT    NOT NULL REFERENCES users (id),
    at           INTEGER NOT NULL,
    UNIQUE (challenge_id, number),
    FOREIGN KEY (challenge_id, finding) REFERENCES findings (challenge_id, number) ON DELETE CASCADE
) STRICT;

-- NULL for a claim on the challenge as a whole.
ALTER TABLE claims ADD COLUMN finding INTEGER;
