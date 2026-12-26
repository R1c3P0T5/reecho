-- An announcement that a sync added has the system "sync" and no user. SQLite changes a CHECK only with its table.
-- external_id and external_at, the ID and the time on the platform, tell it from the others: a platform can give the
-- ID of a deleted one to the next. A platform manages it until the connection is removed.
CREATE TABLE new_announcements (
    id              TEXT    PRIMARY KEY CHECK (length(id) = 12),
    competition_id  TEXT    NOT NULL REFERENCES competitions (id) ON DELETE CASCADE,
    title           TEXT    NOT NULL,
    text            TEXT    NOT NULL,
    user_id         TEXT    REFERENCES users (id),
    system          TEXT    CHECK (system = 'sync'),
    published_at    INTEGER NOT NULL,
    version         INTEGER NOT NULL,
    platform_url    TEXT,
    external_id     TEXT,
    external_at     INTEGER,
    is_managed      INTEGER NOT NULL DEFAULT 0 CHECK (is_managed IN (0, 1)),
    is_truncated    INTEGER NOT NULL DEFAULT 0 CHECK (is_truncated IN (0, 1)),
    links_corrected INTEGER NOT NULL DEFAULT 0 CHECK (links_corrected IN (0, 1)),
    withdrawn_at    INTEGER,
    CHECK ((user_id IS NULL) <> (system IS NULL)),
    CHECK ((external_id IS NULL) = (platform_url IS NULL)),
    CHECK (external_id IS NOT NULL OR external_at IS NULL AND NOT is_managed AND withdrawn_at IS NULL)
) STRICT;
INSERT INTO new_announcements (id, competition_id, title, text, user_id, published_at, version)
SELECT id, competition_id, title, text, user_id, published_at, version FROM announcements ORDER BY rowid;
DROP TABLE announcements;
ALTER TABLE new_announcements RENAME TO announcements;
CREATE INDEX announcements_competition ON announcements (competition_id, published_at);
CREATE UNIQUE INDEX announcements_external_id ON announcements (competition_id, external_id, coalesce(external_at, ''))
    WHERE is_managed;

-- announcements_read_at is when the last sync that could read the announcements looked at the challenges for their names,
-- and announcements_failure why a later one could not. unannounced_announcements counts those that syncs have added
-- since the last announcements_imported event.
ALTER TABLE platform_connections ADD COLUMN announcements_read_at INTEGER;
ALTER TABLE platform_connections ADD COLUMN unannounced_announcements INTEGER NOT NULL DEFAULT 0;
ALTER TABLE platform_connections ADD COLUMN announcements_failure TEXT;
