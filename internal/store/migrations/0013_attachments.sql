-- A file of a challenge. Another upload with the same source and name is its next version.
CREATE TABLE attachments (
    id           TEXT PRIMARY KEY CHECK (length(id) = 12),
    challenge_id TEXT NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    source       TEXT NOT NULL CHECK (source IN ('challenge', 'team')),
    name         TEXT NOT NULL,
    UNIQUE (challenge_id, source, name)
) STRICT;

-- The content is the file that the attachment directory keeps under the hash.
CREATE TABLE attachment_versions (
    attachment_id TEXT    NOT NULL REFERENCES attachments (id) ON DELETE CASCADE,
    version       INTEGER NOT NULL CHECK (version > 0),
    sha256        TEXT    NOT NULL CHECK (length(sha256) = 64), -- in hexadecimal
    size          INTEGER NOT NULL CHECK (size >= 0),
    user_id       TEXT    REFERENCES users (id),
    agent_id      TEXT    REFERENCES agents (id),
    system        TEXT    CHECK (system = 'ctfd'),
    at            INTEGER NOT NULL,
    PRIMARY KEY (attachment_id, version),
    CHECK ((user_id IS NULL) <> (system IS NULL)),
    CHECK (agent_id IS NULL OR user_id IS NOT NULL)
) STRICT;

CREATE INDEX attachment_versions_content ON attachment_versions (sha256);

-- The stored files from the organizers as they were in each revision of the challenge.
-- challenge_revisions.files is the list that CTFd showed, stored or not.
CREATE TABLE challenge_revision_files (
    challenge_id       TEXT    NOT NULL,
    version            INTEGER NOT NULL,
    attachment_id      TEXT    NOT NULL,
    attachment_version INTEGER NOT NULL,
    PRIMARY KEY (challenge_id, version, attachment_id),
    FOREIGN KEY (challenge_id, version) REFERENCES challenge_revisions (challenge_id, version) ON DELETE CASCADE,
    FOREIGN KEY (attachment_id, attachment_version) REFERENCES attachment_versions (attachment_id, version) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;

CREATE INDEX challenge_revision_files_attachment ON challenge_revision_files (attachment_id, attachment_version);
