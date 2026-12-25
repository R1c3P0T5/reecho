package service

import (
	"context"
	"errors"
	"regexp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var (
	ErrInvalidName = errors.New(
		"the name must be 1 to 32 letters, digits, dots, dashes or underscores, and more than one or two dots")
	ErrUnknownUser    = errors.New("no account has this name")
	ErrWrongPassword  = errors.New("the current password is wrong")
	ErrPasswordReused = errors.New("the new password must differ from the current one")
)

var namePattern = regexp.MustCompile(`^[A-Za-z0-9._-]{1,32}$`)

func isValidName(name string) bool {
	// Browsers resolve . and .. in an address.
	return namePattern.MatchString(name) && name != "." && name != ".."
}

// checkName accepts a name that the user with the given ID already has.
func checkName(tx *store.Tx, name, ownID string) error {
	if !isValidName(name) {
		return ErrInvalidName
	}
	owner, _, err := tx.UserByName(name)
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	if owner.ID != ownID {
		return ErrNameTaken
	}
	return nil
}

// CreateFirstUser reports false and changes nothing when a user exists.
func (s *Service) CreateFirstUser(ctx context.Context, name, password string) (created bool, err error) {
	err = s.write(ctx, func(tx *store.Tx) error {
		exists, err := tx.HasUsers()
		if err != nil || exists {
			return err
		}
		if !isValidName(name) {
			return ErrInvalidName
		}
		hash, err := s.hashNewPassword(ctx, password)
		if err != nil {
			return err
		}
		created = true
		user := model.User{Name: name, IsAdmin: true, PasswordChangeRequired: true}
		if user.ID, err = tx.CreateUser(user, hash); err != nil {
			return err
		}
		return recordAccount(tx, Actor{}, model.EventAccountCreated, user)
	})
	return created, err
}

// ResetPassword ends every session of the account, revokes its API tokens in every team
// and requires a password change at the next login.
func (s *Service) ResetPassword(ctx context.Context, name, password string) (disabled bool, err error) {
	hash, err := s.hashNewPassword(ctx, password)
	if err != nil {
		return false, err
	}
	err = s.write(ctx, func(tx *store.Tx) error {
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
		if err := tx.DeleteSessions(user.ID); err != nil {
			return err
		}
		if err := tx.DeleteResetLink(user.ID); err != nil {
			return err
		}
		if err := revokeAPITokensOnReset(tx, user); err != nil {
			return err
		}
		disabled = user.Disabled
		return recordAccount(tx, Actor{}, model.EventPasswordReset, user)
	})
	return disabled, err
}

func revokeAPITokensOnReset(tx *store.Tx, user model.User) error {
	apiTokens, err := tx.APITokensOfUser(user.ID)
	if err != nil {
		return err
	}
	// The event of a team needs a user, and the command on the server has none.
	return revokeAPITokens(tx, Actor{user: user}, apiTokens)
}

// ChangePassword ends every other session of the actor.
func (s *Service) ChangePassword(ctx context.Context, actor Actor, currentPassword, newPassword string) error {
	if err := authorize(actor, changeOwnPassword, noRole); err != nil {
		return err
	}
	if newPassword == currentPassword {
		return ErrPasswordReused
	}
	// Checked later, an invalid new password would reveal unrecorded whether the current one is right.
	if err := validateNewPassword(newPassword); err != nil {
		return err
	}
	err := s.replacePassword(ctx, actor, currentPassword, newPassword)
	if errors.Is(err, ErrWrongPassword) {
		return s.recordRefusal(ctx, actor, model.EventPasswordChangeFailed, actor.user, err)
	}
	return err
}

func (s *Service) replacePassword(ctx context.Context, actor Actor, currentPassword, newPassword string) error {
	checkedHash, err := s.checkOwnPassword(ctx, actor, currentPassword)
	if err != nil {
		return err
	}
	newHash, err := s.hashPassword(ctx, newPassword)
	if err != nil {
		return err
	}
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := requirePasswordHash(tx, actor, checkedHash); err != nil {
			return err
		}
		if err := tx.SetPassword(actor.user.ID, newHash, false); err != nil {
			return err
		}
		if err := tx.DeleteResetLink(actor.user.ID); err != nil {
			return err
		}
		if err := tx.DeleteOtherSessions(actor.user.ID, actor.tokenHash); err != nil {
			return err
		}
		return recordAccount(tx, actor, model.EventPasswordChanged, actor.user)
	})
}

// ChangeName keeps every session of the actor.
func (s *Service) ChangeName(
	ctx context.Context, actor Actor, name, currentPassword string,
) (account model.Account, err error) {
	if err := authorize(actor, changeOwnName, noRole); err != nil {
		return model.Account{}, err
	}
	if name == actor.user.Name {
		return s.Me(ctx, actor)
	}
	// Checked later, a refused name would reveal unrecorded whether the password is right.
	err = s.store.Read(ctx, func(tx *store.Tx) error { return checkName(tx, name, actor.user.ID) })
	if err != nil {
		return model.Account{}, err
	}
	account, err = s.replaceName(ctx, actor, name, currentPassword)
	if errors.Is(err, ErrWrongPassword) {
		err = s.recordRefusal(ctx, actor, model.EventNameChangeFailed, actor.user, err)
	}
	return account, err
}

func (s *Service) replaceName(
	ctx context.Context, actor Actor, name, currentPassword string,
) (account model.Account, err error) {
	checkedHash, err := s.checkOwnPassword(ctx, actor, currentPassword)
	if err != nil {
		return model.Account{}, err
	}
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := requirePasswordHash(tx, actor, checkedHash); err != nil {
			return err
		}
		if err := checkName(tx, name, actor.user.ID); err != nil {
			return err
		}
		// Another request can have changed the name since the login check.
		oldName, err := tx.UserName(actor.user.ID)
		if err != nil {
			return err
		}
		if oldName != name {
			if err := renameUser(tx, actor, oldName, name); err != nil {
				return err
			}
		}
		renamed := actor.user
		renamed.Name = name
		account, err = accountOf(tx, renamed)
		return err
	})
	return account, err
}

func renameUser(tx *store.Tx, actor Actor, oldName, newName string) error {
	if err := tx.SetUserName(actor.user.ID, newName); err != nil {
		return err
	}
	return recordSystem(tx, actor, model.SystemEvent{
		Type: model.EventNameChanged, Subject: identity(actor.user),
		Data: model.EventData{"from": oldName, "to": newName},
	})
}

func (s *Service) checkOwnPassword(ctx context.Context, actor Actor, password string) (checkedHash string, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		checkedHash, err = tx.PasswordHash(actor.user.ID)
		return err
	})
	if err != nil {
		return "", err
	}
	matches, err := s.matchPassword(ctx, password, checkedHash)
	if err != nil {
		return "", err
	}
	if !matches {
		return "", ErrWrongPassword
	}
	return checkedHash, nil
}

// requirePasswordHash fails when another change or a reset replaced the password after the check.
func requirePasswordHash(tx *store.Tx, actor Actor, checkedHash string) error {
	latestHash, err := tx.PasswordHash(actor.user.ID)
	if err != nil {
		return err
	}
	if latestHash != checkedHash {
		return ErrWrongPassword
	}
	return nil
}
