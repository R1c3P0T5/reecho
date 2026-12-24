package service

import (
	"errors"

	"github.com/R1c3P0T5/reecho/internal/store"
)

var (
	ErrInvalidHandle = errors.New(
		"the handle must be 1 to 32 letters, digits, dots, dashes or underscores, and more than one or two dots")
	ErrHandleTaken = errors.New("another team has this handle")
)

// checkHandle accepts a handle that the object with the given ID already has.
func checkHandle(handle, ownID string, findByHandle func(handle string) (id string, err error)) error {
	// Browsers resolve . and .. in an address.
	if !namePattern.MatchString(handle) || handle == "." || handle == ".." {
		return ErrInvalidHandle
	}
	owner, err := findByHandle(handle)
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	if owner != ownID {
		return ErrHandleTaken
	}
	return nil
}
