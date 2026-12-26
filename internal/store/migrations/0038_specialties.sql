-- The keys of what a user is good at, such as ["web","crypto"].
ALTER TABLE users ADD COLUMN specialties TEXT NOT NULL DEFAULT '[]' CHECK (json_type(specialties) = 'array');
