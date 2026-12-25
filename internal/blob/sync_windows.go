package blob

// SyncDir does nothing, because Windows cannot flush a directory.
func SyncDir(string) error { return nil }
