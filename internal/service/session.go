package service

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	// NIST SP 800-63B-4 asks for a new login after at most 30 days.
	sessionLifetime = 30 * 24 * time.Hour

	tokenBytes = 32
)

var ErrWrongCredentials = errors.New("the name or the password is wrong")

// Actor is whoever makes a request. The zero value has not logged in.
type Actor struct {
	user      model.User
	tokenHash []byte
}

type Session struct {
	Token     string
	ExpiresAt time.Time
}

func (s *Service) LogIn(ctx context.Context, name, password string) (session Session, account model.Account, err error) {
	checkedHash, err := s.checkCredentials(ctx, name, password)
	if err != nil {
		return Session{}, model.Account{}, err
	}

	err = s.store.Write(ctx, func(tx *store.Tx) error {
		user, latestHash, err := tx.UserByName(name)
		if err != nil {
			return err
		}
		// A session created after a reset must not come from the old password.
		if latestHash != checkedHash {
			return ErrWrongCredentials
		}
		if session, err = startSession(tx, user.ID); err != nil {
			return err
		}
		account, err = accountOf(tx, user)
		return err
	})
	return session, account, err
}

func startSession(tx *store.Tx, userID string) (Session, error) {
	now := time.Now()
	if err := tx.DeleteExpiredSessions(now); err != nil {
		return Session{}, err
	}
	session := Session{Token: newToken(), ExpiresAt: now.Add(sessionLifetime)}
	return session, tx.CreateSession(hashToken(session.Token), userID, session.ExpiresAt)
}

func (s *Service) checkCredentials(ctx context.Context, name, password string) (passwordHash string, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		_, passwordHash, err = tx.UserByName(name)
		return err
	})
	if errors.Is(err, store.ErrNotFound) {
		// Takes as long as checking a password, so the time does not reveal which names exist.
		if _, err := s.hashPassword(ctx, password); err != nil {
			return "", err
		}
		return "", ErrWrongCredentials
	}
	if err != nil {
		return "", err
	}
	matches, err := s.matchPassword(ctx, password, passwordHash)
	if err != nil {
		return "", err
	}
	if !matches {
		return "", ErrWrongCredentials
	}
	return passwordHash, nil
}

func (s *Service) LogOut(ctx context.Context, actor Actor) error {
	if actor.tokenHash == nil {
		return nil
	}
	return s.store.Write(ctx, func(tx *store.Tx) error { return tx.DeleteSession(actor.tokenHash) })
}

func (a Actor) LoggedIn() bool { return a.user.ID != "" }

func (s *Service) Authenticate(ctx context.Context, sessionToken string) (Actor, error) {
	if sessionToken == "" {
		return Actor{}, nil
	}
	actor := Actor{tokenHash: hashToken(sessionToken)}
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		actor.user, err = tx.UserBySession(actor.tokenHash, time.Now())
		return err
	})
	if errors.Is(err, store.ErrNotFound) {
		return Actor{}, nil
	}
	return actor, err
}

func (s *Service) Me(ctx context.Context, actor Actor) (account model.Account, err error) {
	if err := authorize(actor, viewSelf, noRole); err != nil {
		return model.Account{}, err
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		account, err = accountOf(tx, actor.user)
		return err
	})
	return account, err
}

func accountOf(tx *store.Tx, user model.User) (model.Account, error) {
	teams, err := tx.Memberships(user.ID)
	return model.Account{User: user, Teams: teams}, err
}

func newToken() string {
	secret := make([]byte, tokenBytes)
	_, _ = rand.Read(secret)
	return base64.RawURLEncoding.EncodeToString(secret)
}

func hashToken(token string) []byte {
	hash := sha256.Sum256([]byte(token))
	return hash[:]
}
