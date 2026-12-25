package blob

import (
	"errors"

	"golang.org/x/sys/windows"
)

// isDiskFull recognizes a full disk and a full quota.
func isDiskFull(err error) bool {
	return errors.Is(err, windows.ERROR_DISK_FULL) || errors.Is(err, windows.ERROR_HANDLE_DISK_FULL) ||
		errors.Is(err, windows.ERROR_DISK_QUOTA_EXCEEDED)
}

// diskSpace returns the bytes that this user can still write, and the size of the disk.
func diskSpace(dir string) (available, total uint64, err error) {
	path, err := windows.UTF16PtrFromString(dir)
	if err != nil {
		return 0, 0, err
	}
	err = windows.GetDiskFreeSpaceEx(path, &available, &total, nil)
	return available, total, err
}
