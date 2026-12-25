//go:build !windows

package blob

import (
	"errors"
	"os"
)

// SyncDir writes a directory to disk. A rename is lost in a crash until then.
func SyncDir(path string) (err error) {
	dir, err := os.Open(path) //nolint:gosec // the operator chooses the directory
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, dir.Close()) }()
	return dir.Sync()
}
