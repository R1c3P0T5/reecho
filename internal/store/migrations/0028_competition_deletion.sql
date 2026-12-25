ALTER TABLE competitions ADD COLUMN deleted_at INTEGER;
ALTER TABLE competitions ADD COLUMN deleted_by TEXT REFERENCES users (id);
-- As with teams: a deleted competition holds no handle, and gets this one back on a restore.
ALTER TABLE competitions ADD COLUMN deleted_handle TEXT;
