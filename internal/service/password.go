package service

import (
	"context"
	"errors"
	"fmt"
	"time"
	"unicode/utf8"

	"github.com/alexedwards/argon2id"

	"github.com/R1c3P0T5/reecho/internal/log"
)

const (
	minPasswordCharacters = 8
	maxPasswordBytes      = 1024

	maxConcurrentHashes = 2 // 64 MiB of memory each
	hashSlotTimeout     = 8 * time.Second
)

var (
	ErrInvalidPassword = fmt.Errorf("the password must have at least %d characters and at most %d bytes",
		minPasswordCharacters, maxPasswordBytes)
	ErrBusy = errors.New("the server is checking too many passwords, try again in a moment")
)

// RFC 9106 section 4, second recommended option.
var defaultHashParams = &argon2id.Params{
	Memory:      64 * 1024,
	Iterations:  3,
	Parallelism: 4,
	SaltLength:  16,
	KeyLength:   32,
}

func validateNewPassword(password string) error {
	if utf8.RuneCountInString(password) < minPasswordCharacters || len(password) > maxPasswordBytes {
		return ErrInvalidPassword
	}
	return nil
}

func (s *Service) hashNewPassword(ctx context.Context, password string) (string, error) {
	if err := validateNewPassword(password); err != nil {
		return "", err
	}
	return s.hashPassword(ctx, password)
}

func (s *Service) hashPassword(ctx context.Context, password string) (string, error) {
	if err := s.acquireHashSlot(ctx); err != nil {
		return "", err
	}
	defer s.releaseHashSlot()
	return argon2id.CreateHash(password, s.hashParams)
}

func (s *Service) matchPassword(ctx context.Context, password, hash string) (bool, error) {
	if err := s.acquireHashSlot(ctx); err != nil {
		return false, err
	}
	defer s.releaseHashSlot()
	return argon2id.ComparePasswordAndHash(password, hash)
}

func (s *Service) acquireHashSlot(ctx context.Context) error {
	select {
	case s.hashSlots <- struct{}{}:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	case <-time.After(hashSlotTimeout):
		log.Warn("password", "no free hash slot within %s", hashSlotTimeout)
		return ErrBusy
	}
}

func (s *Service) releaseHashSlot() { <-s.hashSlots }
