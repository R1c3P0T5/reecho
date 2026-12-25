package service

import (
	"errors"
	"fmt"

	"github.com/R1c3P0T5/reecho/internal/store"
)

var (
	ErrInvalidHandle = errors.New(
		"the handle must be 1 to 32 letters, digits, dots, dashes or underscores, and more than one or two dots")
	ErrHandleTaken = errors.New("this handle is taken")
)

// checkHandle accepts a handle that the object with the given ID already has.
func checkHandle(handle, ownID string, findByHandle func(handle string) (id string, err error)) error {
	if !isValidName(handle) {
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

const maxHandleLength = 32

// freeHandle returns the handle or, when an object has it, the first free one with a number.
func freeHandle(handle string, findByHandle func(handle string) (id string, err error)) (string, error) {
	free := handle
	for number := 2; ; number++ {
		_, err := findByHandle(free)
		if errors.Is(err, store.ErrNotFound) {
			return free, nil
		}
		if err != nil {
			return "", err
		}
		suffix := fmt.Sprintf("-%d", number)
		free = handle[:min(len(handle), maxHandleLength-len(suffix))] + suffix
	}
}
