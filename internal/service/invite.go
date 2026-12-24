package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	inviteTokenPrefix = "reecho_invite_" //nolint:gosec // only the public part of a token
	maxInviteUses     = 100
	maxInviteDays     = 30
)

var (
	ErrInvalidInviteLimits = fmt.Errorf("an invite needs 1 to %d uses and an expiry within the next %d days",
		maxInviteUses, maxInviteDays)
	ErrUnusableInvite = errors.New("the invite does not exist or can no longer be used")
	ErrAlreadyMember  = errors.New("this account is already in the team")
	ErrNameTaken      = errors.New("another account has this name")
	ErrLoggedIn       = errors.New("log out before creating an account")
)

// CreateInvite returns the only copy of the token. The draft holds the team, name, expiry and uses.
func (s *Service) CreateInvite(
	ctx context.Context, actor Actor, draft model.Invite,
) (invite model.Invite, token string, err error) {
	token = inviteTokenPrefix + newToken()
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, manageInvites, draft.TeamID); err != nil {
			return err
		}
		now := time.Now()
		if err := validateInvite(&draft, now); err != nil {
			return err
		}
		if err := tx.DeleteExpiredInvites(now); err != nil {
			return err
		}
		invite = draft
		invite.CreatedBy = model.UserIdentity{ID: actor.user.ID, Name: actor.user.Name}
		if invite.ID, err = tx.CreateInvite(hashToken(token), invite); err != nil {
			return err
		}
		return record(tx, actor, model.Event{TeamID: invite.TeamID, Type: model.EventInviteAdded, Data: model.EventData{
			"invite": invite.ID, "name": invite.Name, "uses": invite.UsesLeft, "expires_at": invite.ExpiresAt,
		}})
	})
	return invite, token, err
}

func validateInvite(invite *model.Invite, now time.Time) (err error) {
	if invite.Name = strings.TrimSpace(invite.Name); invite.Name != "" {
		if invite.Name, err = trimTitle(invite.Name); err != nil {
			return err
		}
	}
	// The database keeps whole seconds.
	invite.ExpiresAt = invite.ExpiresAt.UTC().Truncate(time.Second)
	if invite.UsesLeft < 1 || invite.UsesLeft > maxInviteUses ||
		!invite.ExpiresAt.After(now) || invite.ExpiresAt.After(now.Add(maxInviteDays*24*time.Hour)) {
		return ErrInvalidInviteLimits
	}
	return nil
}

func (s *Service) Invites(ctx context.Context, actor Actor, teamID string) (invites []model.Invite, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, manageInvites, teamID); err != nil {
			return err
		}
		invites, err = tx.Invites(teamID, time.Now())
		return err
	})
	return invites, err
}

func (s *Service) DeleteInvite(ctx context.Context, actor Actor, inviteID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		invite, err := tx.Invite(inviteID)
		if errors.Is(err, store.ErrNotFound) {
			return authorize(actor, manageInvites, noRole)
		}
		if err != nil {
			return err
		}
		if err := authorizeInTeam(tx, actor, manageInvites, invite.TeamID); err != nil {
			return err
		}
		if err := tx.DeleteInvite(inviteID); err != nil {
			return err
		}
		return record(tx, actor, model.Event{
			TeamID: invite.TeamID, Type: model.EventInviteDeleted,
			Data: model.EventData{"invite": inviteID, "name": invite.Name},
		})
	})
}

func (s *Service) LookUpInvite(ctx context.Context, token string) (lookup model.InviteLookup, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		invite, err := usableInvite(tx, token)
		if err != nil {
			return err
		}
		lookup.ExpiresAt = invite.ExpiresAt
		lookup.TeamName, err = tx.TeamName(invite.TeamID)
		return err
	})
	return lookup, err
}

func (s *Service) JoinTeam(ctx context.Context, actor Actor, token string) (account model.Account, err error) {
	if err := authorize(actor, joinTeam, noRole); err != nil {
		return model.Account{}, err
	}
	err = s.store.Write(ctx, func(tx *store.Tx) error {
		invite, err := usableInvite(tx, token)
		if err != nil {
			return err
		}
		_, err = tx.MemberRole(invite.TeamID, actor.user.ID)
		if err == nil {
			return ErrAlreadyMember
		}
		if !errors.Is(err, store.ErrNotFound) {
			return err
		}
		if err := acceptInvite(tx, invite, actor); err != nil {
			return err
		}
		account, err = accountOf(tx, actor.user)
		return err
	})
	return account, err
}

// SignUp creates an account in the team of the invite and logs it in.
func (s *Service) SignUp(
	ctx context.Context, actor Actor, token, name, password string,
) (session Session, account model.Account, err error) {
	if actor.LoggedIn() {
		return Session{}, model.Account{}, ErrLoggedIn
	}
	// Without a usable invite, nobody makes the server hash a password.
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		_, err := usableInvite(tx, token)
		return err
	})
	if err != nil {
		return Session{}, model.Account{}, err
	}
	if !namePattern.MatchString(name) {
		return Session{}, model.Account{}, ErrInvalidName
	}
	hash, err := s.hashNewPassword(ctx, password)
	if err != nil {
		return Session{}, model.Account{}, err
	}

	err = s.store.Write(ctx, func(tx *store.Tx) error {
		invite, err := usableInvite(tx, token)
		if err != nil {
			return err
		}
		user, err := createMember(tx, actor, invite, name, hash)
		if err != nil {
			return err
		}
		if session, err = startSession(tx, user.ID); err != nil {
			return err
		}
		account, err = accountOf(tx, user)
		return err
	})
	return session, account, err
}

func createMember(
	tx *store.Tx, actor Actor, invite model.Invite, name, passwordHash string,
) (model.User, error) {
	_, _, err := tx.UserByName(name)
	if err == nil {
		return model.User{}, ErrNameTaken
	}
	if !errors.Is(err, store.ErrNotFound) {
		return model.User{}, err
	}
	user := model.User{Name: name}
	if user.ID, err = tx.CreateUser(user, passwordHash); err != nil {
		return model.User{}, err
	}
	guest := Actor{user: user, address: actor.address}
	err = recordSystem(tx, guest, model.SystemEvent{
		Type: model.EventAccountCreated, Subject: identity(user), InvitedBy: &invite.CreatedBy,
	})
	if err != nil {
		return model.User{}, err
	}
	return user, acceptInvite(tx, invite, guest)
}

func acceptInvite(tx *store.Tx, invite model.Invite, guest Actor) error {
	if err := tx.UseInvite(invite.ID); err != nil {
		return err
	}
	if err := tx.AddMember(invite.TeamID, guest.user.ID, model.RoleMember, &invite.CreatedBy.ID); err != nil {
		return err
	}
	// The last use deletes the invite, so the event keeps its name.
	return recordMember(tx, guest, invite.TeamID, model.EventData{
		"user": guest.user.ID, "from": nil, "to": model.RoleMember,
		"invite": invite.ID, "invite_name": invite.Name, "invited_by": invite.CreatedBy.ID,
	})
}

func usableInvite(tx *store.Tx, token string) (model.Invite, error) {
	invite, err := tx.InviteByToken(hashToken(token), time.Now())
	if errors.Is(err, store.ErrNotFound) {
		return model.Invite{}, ErrUnusableInvite
	}
	return invite, err
}
