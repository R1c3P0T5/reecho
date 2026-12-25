package blob

import "syscall"

// diskSpace returns the bytes that this user can still write, and the size of the file system.
func diskSpace(dir string) (available, total uint64, err error) {
	var stat syscall.Statfs_t
	if err := syscall.Statfs(dir, &stat); err != nil {
		return 0, 0, err
	}
	// Some network file systems count in fragments that are smaller than their blocks.
	unit := uint64(stat.Frsize) //nolint:gosec,unconvert // never negative, and its type depends on the processor
	return stat.Bavail * unit, stat.Blocks * unit, nil
}
