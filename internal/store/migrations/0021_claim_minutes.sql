ALTER TABLE teams ADD COLUMN claim_minutes INTEGER NOT NULL DEFAULT 60 CHECK (claim_minutes BETWEEN 15 AND 1440);

-- A claim that was given its minutes keeps them, and the others take those of the team when renewed.
ALTER TABLE claims ADD COLUMN own_minutes INTEGER NOT NULL DEFAULT 0 CHECK (own_minutes IN (0, 1));

-- Every claim without minutes of its own had 30 until now.
UPDATE claims SET own_minutes = 1 WHERE minutes <> 30;
