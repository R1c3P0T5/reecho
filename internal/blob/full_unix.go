//go:build !windows

package blob

import (
	"errors"
	"syscall"
)

// isDiskFull recognizes a full disk and a full quota.
func isDiskFull(err error) bool {
	return errors.Is(err, syscall.ENOSPC) || errors.Is(err, syscall.EDQUOT)
}
