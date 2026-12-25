//go:build !linux && !darwin && !freebsd && !windows

package blob

import "errors"

func diskSpace(string) (available, total uint64, err error) { return 0, 0, errors.ErrUnsupported }
