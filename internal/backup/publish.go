package backup

import (
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/datadir"
)

// publish makes target with what fill puts into a temporary directory beside it. The directory
// gets the name of target only when it is complete and on disk. target must lie outside source.
func publish(target, source string, fill func(staging string) error) (err error) {
	target, err = filepath.Abs(target)
	if err != nil {
		return err
	}
	if _, err := os.Lstat(target); !errors.Is(err, fs.ErrNotExist) {
		return errors.Join(err, fmt.Errorf("%s exists already", target))
	}
	parent := filepath.Dir(target)
	inside, err := isWithin(parent, source)
	if err != nil {
		return err
	}
	if inside {
		return fmt.Errorf("%s is inside %s", target, source)
	}

	staging, err := os.MkdirTemp(parent, "."+filepath.Base(target)+".partial-*")
	if err != nil {
		return err
	}
	// After the rename, there is nothing left to remove.
	defer func() { err = errors.Join(err, os.RemoveAll(staging)) }()
	if err := os.Mkdir(datadir.Attachments(staging), 0o700); err != nil {
		return err
	}
	if err := fill(staging); err != nil {
		// The staging directory is gone when the operator reads the message.
		return &publishError{err, staging, target}
	}
	if err := errors.Join(blob.SyncDir(datadir.Attachments(staging)), blob.SyncDir(staging)); err != nil {
		return err
	}
	// Rename replaces no directory, so a target that appeared meanwhile stays.
	if err := os.Rename(staging, target); err != nil {
		return err
	}
	return blob.SyncDir(parent)
}

type publishError struct {
	err             error
	staging, target string
}

func (e *publishError) Error() string { return strings.ReplaceAll(e.err.Error(), e.staging, e.target) }

func (e *publishError) Unwrap() error { return e.err }

// isWithin compares files, so that symbolic links and case-insensitive names do not hide a directory.
func isWithin(path, dir string) (bool, error) {
	root, err := os.Stat(dir)
	if err != nil {
		return false, err
	}
	if path, err = filepath.EvalSymlinks(path); err != nil {
		return false, err
	}
	for {
		info, err := os.Stat(path)
		if err != nil {
			return false, err
		}
		if os.SameFile(info, root) {
			return true, nil
		}
		parent := filepath.Dir(path)
		if parent == path {
			return false, nil
		}
		path = parent
	}
}

// copyFile creates target, which must not exist, and writes it to disk.
func copyFile(source, target string) (err error) {
	from, err := os.Open(source) //nolint:gosec // the operator chooses the path
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, from.Close()) }()
	to, err := os.OpenFile(target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600) //nolint:gosec // the operator chooses the path
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, to.Close()) }()
	if _, err := io.Copy(to, from); err != nil {
		return err
	}
	return to.Sync()
}
