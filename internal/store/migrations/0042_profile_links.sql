-- The addresses on a profile. The website becomes the first one.
ALTER TABLE users ADD COLUMN links TEXT NOT NULL DEFAULT '[]' CHECK (json_type(links) = 'array');
UPDATE users SET links = json_array(website) WHERE website != '';
ALTER TABLE users DROP COLUMN website;
