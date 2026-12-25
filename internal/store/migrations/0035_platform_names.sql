-- IDs from a platform are text: not every platform numbers what it has.
ALTER TABLE challenges ADD COLUMN ctfd_text_id TEXT;
ALTER TABLE challenges ADD COLUMN ctfd_previous_text_id TEXT;
UPDATE challenges SET ctfd_text_id = CAST(ctfd_id AS TEXT), ctfd_previous_text_id = CAST(ctfd_previous_id AS TEXT);
DROP INDEX challenges_ctfd;
DROP INDEX challenges_ctfd_previous;
ALTER TABLE challenges DROP COLUMN ctfd_id;
ALTER TABLE challenges DROP COLUMN ctfd_previous_id;
ALTER TABLE challenges RENAME COLUMN ctfd_text_id TO ctfd_id;
ALTER TABLE challenges RENAME COLUMN ctfd_previous_text_id TO ctfd_previous_id;
CREATE UNIQUE INDEX challenges_ctfd ON challenges (competition_id, ctfd_id) WHERE ctfd_id IS NOT NULL;
CREATE UNIQUE INDEX challenges_ctfd_previous ON challenges (competition_id, ctfd_previous_id)
    WHERE ctfd_previous_id IS NOT NULL;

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

CREATE TABLE new_ctfd_solves (
    challenge_id TEXT    NOT NULL PRIMARY KEY REFERENCES challenges (id) ON DELETE CASCADE,
    account_id   TEXT    NOT NULL,
    account      TEXT    NOT NULL,
    solved_at    INTEGER
) STRICT, WITHOUT ROWID;
INSERT INTO new_ctfd_solves (challenge_id, account_id, account, solved_at)
SELECT challenge_id, CAST(account_id AS TEXT), account, solved_at FROM ctfd_solves;
DROP TABLE ctfd_solves;
ALTER TABLE new_ctfd_solves RENAME TO ctfd_solves;

CREATE TABLE new_ctfd_account_members (
    competition_id TEXT    NOT NULL REFERENCES competitions (id) ON DELETE CASCADE,
    account_id     TEXT    NOT NULL,
    account        TEXT    NOT NULL,
    team_id        TEXT    NOT NULL,
    user_id        TEXT    NOT NULL,
    is_chosen      INTEGER NOT NULL CHECK (is_chosen IN (0, 1)),
    PRIMARY KEY (competition_id, account_id),
    FOREIGN KEY (team_id, user_id) REFERENCES memberships (team_id, user_id) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;
INSERT INTO new_ctfd_account_members (competition_id, account_id, account, team_id, user_id, is_chosen)
SELECT competition_id, CAST(account_id AS TEXT), account, team_id, user_id, is_chosen FROM ctfd_account_members;
DROP TABLE ctfd_account_members;
ALTER TABLE new_ctfd_account_members RENAME TO ctfd_account_members;
CREATE INDEX ctfd_account_members_member ON ctfd_account_members (team_id, user_id);
