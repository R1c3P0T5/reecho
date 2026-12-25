-- What the organizers told every team.
CREATE TABLE announcements (
    id             TEXT    PRIMARY KEY CHECK (length(id) = 12),
    competition_id TEXT    NOT NULL REFERENCES competitions (id) ON DELETE CASCADE,
    title          TEXT    NOT NULL,
    text           TEXT    NOT NULL,
    user_id        TEXT    NOT NULL REFERENCES users (id),
    published_at   INTEGER NOT NULL,
    version        INTEGER NOT NULL
) STRICT;

CREATE INDEX announcements_competition ON announcements (competition_id, published_at);

-- The challenges that an announcement is about.
CREATE TABLE announcement_challenges (
    announcement_id TEXT NOT NULL REFERENCES announcements (id) ON DELETE CASCADE,
    challenge_id    TEXT NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    PRIMARY KEY (announcement_id, challenge_id)
) STRICT, WITHOUT ROWID;

CREATE INDEX announcement_challenges_challenge ON announcement_challenges (challenge_id);
