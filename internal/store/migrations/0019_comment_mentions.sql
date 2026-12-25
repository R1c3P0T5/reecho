-- The IDs of the members that the text named when it was written.
ALTER TABLE comments ADD COLUMN mentioned TEXT NOT NULL DEFAULT '[]' CHECK (json_type(mentioned) = 'array');
