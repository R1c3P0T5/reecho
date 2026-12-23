package service

import (
	"context"
	"errors"
	"regexp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrInvalidName = errors.New("the name must be 1 to 32 letters, digits, dots, dashes or underscores")

var namePattern = regexp.MustCompile(`^[A-Za-z0-9._-]{1,32}$`)

// CreateFirstUser reports false and changes nothing when a user exists.
func (s *Service) CreateFirstUser(ctx context.Context, name, password string) (created bool, err error) {
	err = s.store.Write(ctx, func(tx *store.Tx) error {
		exists, err := tx.HasUsers()
		if err != nil || exists {
			return err
		}
		if !namePattern.MatchString(name) {
			return ErrInvalidName
		}
		hash, err := s.hashNewPassword(ctx, password)
		if err != nil {
			return err
		}
		created = true
		return tx.CreateUser(model.User{Name: name, IsAdmin: true, PasswordChangeRequired: true}, hash)
	})
	return created, err
}
