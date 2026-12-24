ALTER TABLE system_events ADD COLUMN data TEXT NOT NULL DEFAULT '{}' CHECK (json_type(data) = 'object');
