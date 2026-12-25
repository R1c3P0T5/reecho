-- What the header of a stored content says. Content without a row has not been read yet.
CREATE TABLE content_images (
    sha256 TEXT PRIMARY KEY CHECK (length(sha256) = 64), -- in hexadecimal
    format TEXT CHECK (format IN ('png', 'jpeg', 'gif')),       -- NULL for content that the web app does not show
    width  INTEGER CHECK (width > 0),
    height INTEGER CHECK (height > 0),
    CHECK ((format IS NULL) = (width IS NULL) AND (format IS NULL) = (height IS NULL))
) STRICT, WITHOUT ROWID;
