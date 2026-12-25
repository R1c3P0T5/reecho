-- The pictures that the description and hints of a challenge have on CTFd, by the address as written.
CREATE TABLE challenge_pictures (
    challenge_id TEXT NOT NULL REFERENCES challenges (id) ON DELETE CASCADE,
    address      TEXT NOT NULL,
    sha256       TEXT CHECK (length(sha256) = 64), -- NULL until the picture is stored
    size         INTEGER CHECK (size >= 0),
    failures     INTEGER NOT NULL DEFAULT 0 CHECK (failures >= 0),
    retry_at     INTEGER, -- NULL once stored
    PRIMARY KEY (challenge_id, address),
    CHECK ((sha256 IS NULL) = (size IS NULL))
) STRICT, WITHOUT ROWID;

CREATE INDEX challenge_pictures_content ON challenge_pictures (sha256);
