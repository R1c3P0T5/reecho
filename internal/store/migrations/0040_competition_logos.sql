-- The content of the logo of a competition.
ALTER TABLE competitions ADD COLUMN logo_sha256 TEXT CHECK (length(logo_sha256) = 64); -- in hexadecimal
ALTER TABLE competitions ADD COLUMN logo_size INTEGER CHECK (logo_size >= 0);

CREATE INDEX competitions_logo ON competitions (logo_sha256) WHERE logo_sha256 IS NOT NULL;
