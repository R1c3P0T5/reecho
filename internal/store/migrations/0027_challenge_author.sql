-- The author of a challenge, as CTFd or a member writes it.
ALTER TABLE challenges ADD COLUMN author TEXT NOT NULL DEFAULT '';
ALTER TABLE challenge_revisions ADD COLUMN author TEXT NOT NULL DEFAULT '';
