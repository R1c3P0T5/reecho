package blob

// Windows cannot flush a directory.
func syncDir(string) error { return nil }
