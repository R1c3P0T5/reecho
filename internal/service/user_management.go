package service

import (
	"context"
	"errors"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	resetTokenPrefix  = "reecho_reset_" //nolint:gosec // only the public part of a token
	resetLinkLifetime = time.Hour
)

var (
	ErrOwnAccount        = errors.New("this cannot be done to your own account")
	ErrLastAdministrator = errors.New("the server needs an enabled system administrator")
	ErrAccountDisabled   = errors.New("this account is disabled")
	ErrUnusableResetLink = errors.New("the link does not exist or can no longer be used")
)

func (s *Service) Users(ctx context.Context, actor Actor) (users []model.UserSummary, err error) {
	if err := authorize(actor, manageUsers, noRole); err != nil {
		return nil, err
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if users, err = tx.UserSummaries(); err != nil {
			return err
		}
		return addTeams(tx, users)
	})
	return users, err
}

func addTeams(tx *store.Tx, users []model.UserSummary) error {
	teams, err := tx.TeamsOfUsers()
	if err != nil {
		return err
	}
	byID := make(map[string]*model.UserSummary, len(users))
	for i := range users {
		byID[users[i].ID] = &users[i]
	}
	for _, team := range teams {
		user := byID[team.UserID]
		user.Teams = append(user.Teams, team.TeamName)
		if team.OnlyCaptain {
			user.OnlyCaptainOf = append(user.OnlyCaptainOf, team.TeamName)
		}
	}
	return nil
}

// CreateResetLink returns the only copy of the token.
func (s *Service) CreateResetLink(
	ctx context.Context, actor Actor, userID, ownPassword string,
) (token string, expiresAt time.Time, err error) {
	token = resetTokenPrefix + newToken()
	err = s.changeUser(ctx, actor, userID, ownPassword, func(tx *store.Tx, admin Actor, user model.User) error {
		if user.ID == admin.user.ID {
			return ErrOwnAccount
		}
		if user.Disabled {
			return ErrAccountDisabled
		}
		expiresAt = tx.Now().Add(resetLinkLifetime).UTC().Truncate(time.Second)
		if err := tx.SetResetLink(user.ID, admin.user.ID, hashToken(token), expiresAt); err != nil {
			return err
		}
		return recordAccount(tx, admin, model.EventResetLinkCreated, user)
	})
	if err != nil {
		return "", time.Time{}, err
	}
	return token, expiresAt, nil
}

// DisableUser ends the sessions and the claims of the account. Its API tokens stop working while it is disabled.
func (s *Service) DisableUser(ctx context.Context, actor Actor, userID, ownPassword string) error {
	return s.changeUser(ctx, actor, userID, ownPassword, func(tx *store.Tx, admin Actor, user model.User) error {
		if user.ID == admin.user.ID {
			return ErrOwnAccount
		}
		if user.Disabled {
			return nil
		}
		if err := tx.SetUserDisabled(user.ID, true); err != nil {
			return err
		}
		if err := tx.DeleteSessions(user.ID); err != nil {
			return err
		}
		if err := endClaimsInAllTeams(tx, user.ID); err != nil {
			return err
		}
		if err := tx.DeleteResetLink(user.ID); err != nil {
			return err
		}
		if err := tx.DeleteResetLinksCreatedBy(user.ID); err != nil {
			return err
		}
		return recordAccount(tx, admin, model.EventAccountDisabled, user)
	})
}

// endClaimsInAllTeams ends the claims of the user and their clients, as removal from a team does.
func endClaimsInAllTeams(tx *store.Tx, userID string) error {
	teams, err := tx.Memberships(userID)
	if err != nil {
		return err
	}
	for _, team := range teams {
		if err := tx.EndClaimsOfUser(team.TeamID, userID, model.ClaimLeft); err != nil {
			return err
		}
	}
	return nil
}

func (s *Service) EnableUser(ctx context.Context, actor Actor, userID, ownPassword string) error {
	return s.changeUser(ctx, actor, userID, ownPassword, func(tx *store.Tx, admin Actor, user model.User) error {
		if !user.Disabled {
			return nil
		}
		if err := tx.SetUserDisabled(user.ID, false); err != nil {
			return err
		}
		return recordAccount(tx, admin, model.EventAccountEnabled, user)
	})
}

func (s *Service) AddAdministrator(ctx context.Context, actor Actor, userID, ownPassword string) error {
	return s.changeUser(ctx, actor, userID, ownPassword, func(tx *store.Tx, admin Actor, user model.User) error {
		if user.IsAdmin {
			return nil
		}
		if err := tx.SetAdministrator(user.ID, true); err != nil {
			return err
		}
		// Another administrator may hold the link, which would now give the role.
		if err := tx.DeleteResetLink(user.ID); err != nil {
			return err
		}
		return recordAccount(tx, admin, model.EventAdministratorAdded, user)
	})
}

func (s *Service) RemoveAdministrator(ctx context.Context, actor Actor, userID, ownPassword string) error {
	return s.changeUser(ctx, actor, userID, ownPassword, func(tx *store.Tx, admin Actor, user model.User) error {
		if !user.IsAdmin {
			return nil
		}
		if err := tx.SetAdministrator(user.ID, false); err != nil {
			return err
		}
		if err := tx.DeleteResetLinksCreatedBy(user.ID); err != nil {
			return err
		}
		return recordAccount(tx, admin, model.EventAdministratorRemoved, user)
	})
}

// RevokeAPITokensOfUser records each revocation in the activity of its team.
func (s *Service) RevokeAPITokensOfUser(ctx context.Context, actor Actor, userID, ownPassword string) error {
	return s.changeUser(ctx, actor, userID, ownPassword, func(tx *store.Tx, admin Actor, user model.User) error {
		apiTokens, err := tx.APITokensOfUser(user.ID)
		if err != nil {
			return err
		}
		if err := revokeAPITokens(tx, admin, apiTokens); err != nil {
			return err
		}
		return recordAccount(tx, admin, model.EventAPITokensRevoked, user)
	})
}

type userChange func(tx *store.Tx, admin Actor, user model.User) error

// changeUser is the only way for a system administrator to change an account.
func (s *Service) changeUser(ctx context.Context, actor Actor, userID, ownPassword string, change userChange) error {
	if err := authorize(actor, manageUsers, noRole); err != nil {
		return err
	}
	var user model.User
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		user, err = tx.User(userID)
		return err
	})
	if err != nil {
		return err
	}
	checkedHash, err := s.checkOwnPassword(ctx, actor, ownPassword)
	if errors.Is(err, ErrWrongPassword) {
		return s.recordRefusal(ctx, actor, model.EventAccountChangeFailed, user, err)
	}
	if err != nil {
		return err
	}
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		// Another request can have taken the role from the actor since the authentication.
		admin := actor
		if admin.user, err = currentUser(tx, actor); err != nil {
			return err
		}
		if err := authorize(admin, manageUsers, noRole); err != nil {
			return err
		}
		if err := requirePasswordHash(tx, admin, checkedHash); err != nil {
			return err
		}
		if user, err = tx.User(userID); err != nil {
			return err
		}
		if err := change(tx, admin, user); err != nil {
			return err
		}
		return requireAdministrator(tx)
	})
}

func requireAdministrator(tx *store.Tx) error {
	found, err := tx.HasEnabledAdministrator()
	if err == nil && !found {
		return ErrLastAdministrator
	}
	return err
}

// LookUpResetLink needs no login: the token is the permission.
func (s *Service) LookUpResetLink(ctx context.Context, token string) (lookup model.ResetLinkLookup, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		user, expiresAt, err := userByResetLink(tx, token)
		lookup = model.ResetLinkLookup{Name: user.Name, ExpiresAt: expiresAt}
		return err
	})
	return lookup, err
}

// ResetPasswordByLink uses up the link and ends every session of the account. API tokens stay.
func (s *Service) ResetPasswordByLink(ctx context.Context, actor Actor, token, password string) error {
	// Without a usable link, nobody makes the server hash a password.
	if _, err := s.LookUpResetLink(ctx, token); err != nil {
		return err
	}
	hash, err := s.hashNewPassword(ctx, password)
	if err != nil {
		return err
	}
	return s.write(ctx, func(tx *store.Tx) error {
		user, _, err := userByResetLink(tx, token)
		if err != nil {
			return err
		}
		if err := tx.DeleteResetLink(user.ID); err != nil {
			return err
		}
		if err := tx.SetPassword(user.ID, hash, false); err != nil {
			return err
		}
		if err := tx.DeleteSessions(user.ID); err != nil {
			return err
		}
		if err := recordResetInTeams(tx, user); err != nil {
			return err
		}
		return recordAccount(tx, Actor{address: actor.address}, model.EventPasswordResetByLink, user)
	})
}

func userByResetLink(tx *store.Tx, token string) (model.User, time.Time, error) {
	user, expiresAt, err := tx.UserByResetLink(hashToken(token))
	if errors.Is(err, store.ErrNotFound) {
		return model.User{}, time.Time{}, ErrUnusableResetLink
	}
	return user, expiresAt, err
}

func recordResetInTeams(tx *store.Tx, user model.User) error {
	teams, err := tx.Memberships(user.ID)
	if err != nil {
		return err
	}
	for _, team := range teams {
		err := record(tx, Actor{user: user}, model.Event{
			TeamID: team.TeamID, Type: model.EventMemberPasswordReset,
			Data: model.EventData{"user": user.ID},
		})
		if err != nil {
			return err
		}
	}
	return nil
}
