package service

import (
	"context"
	"errors"
	"regexp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var (
	ErrInvalidName    = errors.New("the name must be 1 to 32 letters, digits, dots, dashes or underscores")
	ErrUnknownUser    = errors.New("no account has this name")
	ErrWrongPassword  = errors.New("the current password is wrong")
	ErrPasswordReused = errors.New("the new password must differ from the current one")
)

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
		_, err = tx.CreateUser(model.User{Name: name, IsAdmin: true, PasswordChangeRequired: true}, hash)
		return err
	})
	return created, err
}

// ResetPassword ends every session of the account and requires a password change at the next login.
func (s *Service) ResetPassword(ctx context.Context, name, password string) error {
	hash, err := s.hashNewPassword(ctx, password)
	if err != nil {
		return err
	}
	return s.store.Write(ctx, func(tx *store.Tx) error {
		user, _, err := tx.UserByName(name)
		if errors.Is(err, store.ErrNotFound) {
			return ErrUnknownUser
		}
		if err != nil {
			return err
		}
		if err := tx.SetPassword(user.ID, hash, true); err != nil {
			return err
		}
		return tx.DeleteSessions(user.ID)
	})
}

// ChangePassword ends every other session of the actor.
func (s *Service) ChangePassword(ctx context.Context, actor Actor, currentPassword, newPassword string) error {
	if err := authorize(actor, changeOwnPassword, noRole); err != nil {
		return err
	}
	if newPassword == currentPassword {
		return ErrPasswordReused
	}

	var checkedHash string
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		checkedHash, err = tx.PasswordHash(actor.user.ID)
		return err
	})
	if err != nil {
		return err
	}
	matches, err := s.matchPassword(ctx, currentPassword, checkedHash)
	if err != nil {
		return err
	}
	if !matches {
		return ErrWrongPassword
	}
	newHash, err := s.hashNewPassword(ctx, newPassword)
	if err != nil {
		return err
	}
	return s.store.Write(ctx, func(tx *store.Tx) error {
		latestHash, err := tx.PasswordHash(actor.user.ID)
		if err != nil {
			return err
		}
		// Another change or a reset replaced the password after the check.
		if latestHash != checkedHash {
			return ErrWrongPassword
		}
		if err := tx.SetPassword(actor.user.ID, newHash, false); err != nil {
			return err
		}
		return tx.DeleteOtherSessions(actor.user.ID, actor.tokenHash)
	})
}
