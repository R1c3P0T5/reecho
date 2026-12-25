-- Only an author that a member has named. Leaving the team deletes it.
CREATE TABLE writeup_authors (
    challenge_id TEXT NOT NULL PRIMARY KEY REFERENCES challenges (id) ON DELETE CASCADE,
    team_id      TEXT NOT NULL,
    user_id      TEXT NOT NULL,
    FOREIGN KEY (team_id, user_id) REFERENCES memberships (team_id, user_id) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;

CREATE INDEX writeup_authors_member ON writeup_authors (team_id, user_id);
