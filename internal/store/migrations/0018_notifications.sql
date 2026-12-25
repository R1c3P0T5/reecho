-- The last number that a notification of the user got. A deleted notification does not give its number back.
ALTER TABLE users ADD COLUMN last_notification INTEGER NOT NULL DEFAULT 0;

-- Leaving the team deletes the notifications from it.
CREATE TABLE notifications (
    user_id TEXT    NOT NULL,
    number  INTEGER NOT NULL,
    team_id TEXT    NOT NULL,
    seq     INTEGER NOT NULL,
    -- A newer notification replaces the unread one with the same key.
    replace_key TEXT,
    read_at INTEGER,
    PRIMARY KEY (user_id, number),
    UNIQUE (team_id, user_id, seq),
    FOREIGN KEY (team_id, user_id) REFERENCES memberships (team_id, user_id) ON DELETE CASCADE,
    FOREIGN KEY (team_id, seq) REFERENCES events (team_id, seq)
) STRICT, WITHOUT ROWID;

CREATE UNIQUE INDEX notifications_unread ON notifications (user_id, replace_key) WHERE read_at IS NULL;

-- For the authors of the comments without reading the texts.
CREATE INDEX comments_author ON comments (challenge_id, user_id);

-- The challenges that syncs have added since the last challenges_imported event. A sync that breaks off leaves them to the next.
ALTER TABLE ctfd_sources ADD COLUMN unannounced_challenges INTEGER NOT NULL DEFAULT 0;
