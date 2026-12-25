-- The tables and columns of a connected platform take names that do not say CTFd. IDs from a platform become text,
-- because not every platform numbers what it has.
ALTER TABLE challenges ADD COLUMN external_id TEXT;
ALTER TABLE challenges ADD COLUMN previous_external_id TEXT;
UPDATE challenges SET external_id = CAST(ctfd_id AS TEXT), previous_external_id = CAST(ctfd_previous_id AS TEXT);
DROP INDEX challenges_ctfd;
DROP INDEX challenges_ctfd_previous;
ALTER TABLE challenges DROP COLUMN ctfd_id;
ALTER TABLE challenges DROP COLUMN ctfd_previous_id;
ALTER TABLE challenges RENAME COLUMN ctfd_previous_url TO previous_platform_url;
ALTER TABLE challenges RENAME COLUMN ctfd_solved TO solved_on_platform;
ALTER TABLE challenges RENAME COLUMN ctfd_locked TO locked;
ALTER TABLE challenges RENAME COLUMN ctfd_missing_since TO missing_on_platform_since;
CREATE UNIQUE INDEX challenges_external_id ON challenges (competition_id, external_id) WHERE external_id IS NOT NULL;
CREATE UNIQUE INDEX challenges_previous_external_id ON challenges (competition_id, previous_external_id)
    WHERE previous_external_id IS NOT NULL;

UPDATE challenges SET hints = (
    SELECT json_group_array(json_set(value, '$.id', CAST(value ->> 'id' AS TEXT))) FROM json_each(challenges.hints))
WHERE hints <> '[]';
UPDATE challenge_revisions SET hints = (
    SELECT json_group_array(json_set(value, '$.id', CAST(value ->> 'id' AS TEXT))) FROM json_each(challenge_revisions.hints))
WHERE hints <> '[]';
UPDATE events SET data = json_set(data, '$.hints', json((
    SELECT json_group_array(CAST(value AS TEXT)) FROM json_each(events.data, '$.hints'))))
WHERE type = 'hints_unlocked';
UPDATE events SET data = json_set(data, '$.ctfd_id', CAST(data ->> 'ctfd_id' AS TEXT))
WHERE type IN ('challenge_linked', 'challenge_unlinked');

ALTER TABLE attachments RENAME COLUMN ctfd_path TO external_path;
ALTER TABLE attachments RENAME COLUMN ctfd_etag TO external_etag;
ALTER TABLE attachments RENAME COLUMN ctfd_failures TO download_failures;
ALTER TABLE attachments RENAME COLUMN ctfd_retry_at TO download_retry_at;
DROP INDEX attachments_ctfd;
CREATE UNIQUE INDEX attachments_external_path ON attachments (challenge_id, external_path)
    WHERE external_path IS NOT NULL;

-- kind is the platform. It has no CHECK, which would need a rebuild of the table for each platform.
CREATE TABLE platform_connections (
    competition_id         TEXT    PRIMARY KEY REFERENCES competitions (id) ON DELETE CASCADE,
    kind                   TEXT    NOT NULL,
    url                    TEXT    NOT NULL,
    credential_kind        TEXT    NOT NULL CHECK (credential_kind IN ('token', 'session')),
    sealed_credential      BLOB    NOT NULL,
    account                TEXT    NOT NULL,
    interval_minutes       INTEGER NOT NULL DEFAULT 5 CHECK (interval_minutes BETWEEN 1 AND 60),
    last_success_at        INTEGER,
    last_failure_at        INTEGER,
    last_failure           TEXT,
    failures               INTEGER NOT NULL DEFAULT 0,
    next_sync_at           INTEGER,
    files_missing_since    INTEGER,
    unannounced_challenges INTEGER NOT NULL DEFAULT 0,
    CHECK ((last_failure_at IS NULL) = (last_failure IS NULL))
) STRICT;
INSERT INTO platform_connections (competition_id, kind, url, credential_kind, sealed_credential, account,
    interval_minutes, last_success_at, last_failure_at, last_failure, failures, next_sync_at, files_missing_since,
    unannounced_challenges)
SELECT competition_id, 'ctfd', url, credential_kind, sealed_credential, account,
    interval_minutes, last_success_at, last_failure_at, last_failure, failures, next_sync_at, files_missing_since,
    unannounced_challenges
FROM ctfd_sources;
DROP TABLE ctfd_sources;
CREATE INDEX platform_connections_due ON platform_connections (next_sync_at);

CREATE TABLE platform_solves (
    challenge_id TEXT    NOT NULL PRIMARY KEY REFERENCES challenges (id) ON DELETE CASCADE,
    account_id   TEXT    NOT NULL,
    account      TEXT    NOT NULL,
    solved_at    INTEGER
) STRICT, WITHOUT ROWID;
INSERT INTO platform_solves (challenge_id, account_id, account, solved_at)
SELECT challenge_id, CAST(account_id AS TEXT), account, solved_at FROM ctfd_solves;
DROP TABLE ctfd_solves;

CREATE TABLE platform_account_members (
    competition_id TEXT    NOT NULL REFERENCES competitions (id) ON DELETE CASCADE,
    account_id     TEXT    NOT NULL,
    account        TEXT    NOT NULL,
    team_id        TEXT    NOT NULL,
    user_id        TEXT    NOT NULL,
    is_chosen      INTEGER NOT NULL CHECK (is_chosen IN (0, 1)),
    PRIMARY KEY (competition_id, account_id),
    FOREIGN KEY (team_id, user_id) REFERENCES memberships (team_id, user_id) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;
INSERT INTO platform_account_members (competition_id, account_id, account, team_id, user_id, is_chosen)
SELECT competition_id, CAST(account_id AS TEXT), account, team_id, user_id, is_chosen FROM ctfd_account_members;
DROP TABLE ctfd_account_members;
CREATE INDEX platform_account_members_member ON platform_account_members (team_id, user_id);
