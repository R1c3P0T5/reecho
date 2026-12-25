-- A deleted file keeps its row and versions until it is purged, and its name is free for another file.
-- The unique constraint on the name can only be replaced with the table.
CREATE TABLE new_attachments (
    id                TEXT PRIMARY KEY CHECK (length(id) = 12),
    challenge_id      TEXT NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    source            TEXT NOT NULL CHECK (source IN ('challenge', 'team')),
    name              TEXT NOT NULL,
    ctfd_path         TEXT,
    ctfd_etag         TEXT,
    not_stored_reason TEXT CHECK (not_stored_reason IN
        ('pending', 'too_large', 'quota_exceeded', 'too_many_versions', 'address_not_allowed', 'download_failed')),
    ctfd_failures     INTEGER NOT NULL DEFAULT 0,
    ctfd_retry_at     INTEGER,
    removed           INTEGER NOT NULL DEFAULT 0,
    deleted_at        INTEGER,
    deleted_by        TEXT REFERENCES users (id),
    CHECK ((deleted_at IS NULL) = (deleted_by IS NULL))
) STRICT;

INSERT INTO new_attachments SELECT *, NULL, NULL FROM attachments;
DROP TABLE attachments;
ALTER TABLE new_attachments RENAME TO attachments;

CREATE INDEX attachments_challenge ON attachments (challenge_id);
CREATE UNIQUE INDEX attachments_name ON attachments (challenge_id, source, name) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX attachments_ctfd ON attachments (challenge_id, ctfd_path) WHERE ctfd_path IS NOT NULL;
