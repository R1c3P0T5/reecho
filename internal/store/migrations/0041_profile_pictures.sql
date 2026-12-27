ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT '';
-- The content of the profile picture of a user.
ALTER TABLE users ADD COLUMN picture_sha256 TEXT CHECK (length(picture_sha256) = 64); -- in hexadecimal
ALTER TABLE users ADD COLUMN picture_size INTEGER CHECK (picture_size >= 0);

CREATE INDEX users_picture ON users (picture_sha256) WHERE picture_sha256 IS NOT NULL;
