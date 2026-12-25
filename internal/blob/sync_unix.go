//go:build !windows

package blob

import (
	"errors"
	"os"
)

// A rename is lost in a crash until its directory is on disk.
func syncDir(path string) (err error) {
	dir, err := os.Open(path) //nolint:gosec // the operator chooses the directory
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, dir.Close()) }()
	return dir.Sync()
}
