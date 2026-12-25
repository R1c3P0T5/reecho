-- account is the user on CTFd who submitted the accepted flag. solved_at is NULL when CTFd gave no time.
CREATE TABLE ctfd_solves (
    challenge_id TEXT    NOT NULL PRIMARY KEY REFERENCES challenges (id) ON DELETE CASCADE,
    account_id   INTEGER NOT NULL,
    account      TEXT    NOT NULL,
    solved_at    INTEGER
) STRICT, WITHOUT ROWID;

-- The members of CTFd accounts: found by name by a sync, or chosen by a captain. account is the name of the account
-- on CTFd, so that an ID that CTFd has given to another account since does not count.
CREATE TABLE ctfd_account_members (
    competition_id TEXT    NOT NULL REFERENCES competitions (id) ON DELETE CASCADE,
    account_id     INTEGER NOT NULL,
    account        TEXT    NOT NULL,
    team_id        TEXT    NOT NULL,
    user_id        TEXT    NOT NULL,
    is_chosen      INTEGER NOT NULL CHECK (is_chosen IN (0, 1)),
    PRIMARY KEY (competition_id, account_id),
    FOREIGN KEY (team_id, user_id) REFERENCES memberships (team_id, user_id) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;

CREATE INDEX ctfd_account_members_member ON ctfd_account_members (team_id, user_id);
