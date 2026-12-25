-- The path identifies a file on CTFd, where a replaced file gets another one.
ALTER TABLE attachments ADD COLUMN ctfd_path TEXT;
-- The tag of the content that a sync stored last, without which the next check downloads the file again.
ALTER TABLE attachments ADD COLUMN ctfd_etag TEXT;
-- Why the content that CTFd lists now is not stored. The versions are then older content, if there are any.
ALTER TABLE attachments ADD COLUMN not_stored_reason TEXT CHECK (not_stored_reason IN
    ('pending', 'too_large', 'quota_exceeded', 'too_many_versions', 'address_not_allowed', 'download_failed'));
-- The failed downloads since the path was new, and when a scheduled sync tries again.
ALTER TABLE attachments ADD COLUMN ctfd_failures INTEGER NOT NULL DEFAULT 0;
ALTER TABLE attachments ADD COLUMN ctfd_retry_at INTEGER;
-- A file that CTFd no longer lists stays for the revisions that had it.
ALTER TABLE attachments ADD COLUMN removed INTEGER NOT NULL DEFAULT 0;

-- The first sync that left files for the next one. They keep a competition due for a while after its end.
ALTER TABLE ctfd_sources ADD COLUMN files_missing_since INTEGER;

-- The names of files were kept apart from the attachments, in the challenge and in each revision.
-- A file that a member uploaded under a name that CTFd lists is that file.
UPDATE attachments SET ctfd_path = (
    SELECT min(f.value ->> 'path') FROM challenges c, json_each(c.files) f
    WHERE c.id = attachments.challenge_id AND f.value ->> 'name' = attachments.name)
WHERE source = 'challenge';

INSERT INTO attachments (id, challenge_id, source, name, ctfd_path, not_stored_reason, removed)
SELECT lower(hex(randomblob(6))), challenge_id, 'challenge',
    iif(row_number() OVER (PARTITION BY challenge_id, name ORDER BY removed, path) = 1
            AND NOT EXISTS (SELECT 1 FROM attachments a
                WHERE a.challenge_id = listed.challenge_id AND a.source = 'challenge' AND a.name = listed.name),
        name, name || ' (' || lower(hex(randomblob(6))) || ')'),
    path, 'pending', removed
FROM (
    SELECT challenge_id, path, min(name) AS name, min(removed) AS removed
    FROM (
        SELECT c.id AS challenge_id, f.value ->> 'path' AS path, f.value ->> 'name' AS name, 0 AS removed
        FROM challenges c, json_each(c.files) f
        UNION ALL
        SELECT r.challenge_id, f.value ->> 'path', f.value ->> 'name', 1
        FROM challenge_revisions r, json_each(r.files) f
    )
    GROUP BY challenge_id, path
) listed
WHERE NOT EXISTS (SELECT 1 FROM attachments a WHERE a.challenge_id = listed.challenge_id AND a.ctfd_path = listed.path);

CREATE UNIQUE INDEX attachments_ctfd ON attachments (challenge_id, ctfd_path) WHERE ctfd_path IS NOT NULL;

-- attachment_version is NULL for a file that was not stored at the time of the revision.
CREATE TABLE new_challenge_revision_files (
    challenge_id       TEXT    NOT NULL,
    version            INTEGER NOT NULL,
    attachment_id      TEXT    NOT NULL REFERENCES attachments (id) ON DELETE CASCADE,
    attachment_version INTEGER,
    PRIMARY KEY (challenge_id, version, attachment_id),
    FOREIGN KEY (challenge_id, version) REFERENCES challenge_revisions (challenge_id, version) ON DELETE CASCADE,
    FOREIGN KEY (attachment_id, attachment_version) REFERENCES attachment_versions (attachment_id, version) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;

INSERT INTO new_challenge_revision_files (challenge_id, version, attachment_id, attachment_version)
SELECT challenge_id, version, attachment_id, attachment_version FROM challenge_revision_files
UNION
SELECT r.challenge_id, r.version, a.id, NULL
FROM challenge_revisions r, json_each(r.files) f
JOIN attachments a ON a.challenge_id = r.challenge_id AND a.ctfd_path = f.value ->> 'path'
WHERE NOT EXISTS (SELECT 1 FROM challenge_revision_files s
    WHERE s.challenge_id = r.challenge_id AND s.version = r.version AND s.attachment_id = a.id);

DROP TABLE challenge_revision_files;
ALTER TABLE new_challenge_revision_files RENAME TO challenge_revision_files;
CREATE INDEX challenge_revision_files_attachment ON challenge_revision_files (attachment_id, attachment_version);

ALTER TABLE challenges DROP COLUMN files;
ALTER TABLE challenge_revisions DROP COLUMN files;
