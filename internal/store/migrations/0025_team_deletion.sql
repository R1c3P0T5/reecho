ALTER TABLE teams ADD COLUMN deleted_at INTEGER;
ALTER TABLE teams ADD COLUMN deleted_by TEXT REFERENCES users (id);
-- A deleted team holds no handle, and gets this one back on a restore.
ALTER TABLE teams ADD COLUMN deleted_handle TEXT;
