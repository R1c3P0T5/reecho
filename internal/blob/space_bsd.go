//go:build darwin || freebsd

package blob

import "syscall"

// diskSpace returns the bytes that this user can still write, and the size of the file system.
func diskSpace(dir string) (available, total uint64, err error) {
	var stat syscall.Statfs_t
	if err := syscall.Statfs(dir, &stat); err != nil {
		return 0, 0, err
	}
	unit := uint64(stat.Bsize)
	// FreeBSD counts below zero when only the space that it keeps for root is left.
	return uint64(max(stat.Bavail, 0)) * unit, stat.Blocks * unit, nil //nolint:unconvert // signed on FreeBSD
}
