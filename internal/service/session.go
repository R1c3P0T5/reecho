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

	sessionTokenBytes = 32
)

var (
	ErrUnauthenticated  = errors.New("log in first")
	ErrWrongCredentials = errors.New("the name or the password is wrong")
)

// Actor is whoever makes a request. The zero value has not logged in.
type Actor struct {
	user      model.User
	tokenHash []byte
}

type Session struct {
	Token     string
	ExpiresAt time.Time
}

func (s *Service) LogIn(ctx context.Context, name, password string) (Session, model.User, error) {
	checkedHash, err := s.checkCredentials(ctx, name, password)
	if err != nil {
		return Session{}, model.User{}, err
	}

	secret := make([]byte, sessionTokenBytes)
	_, _ = rand.Read(secret)
	now := time.Now()
	session := Session{Token: base64.RawURLEncoding.EncodeToString(secret), ExpiresAt: now.Add(sessionLifetime)}

	var user model.User
	err = s.store.Write(ctx, func(tx *store.Tx) (err error) {
		var latestHash string
		if user, latestHash, err = tx.UserByName(name); err != nil {
			return err
		}
		// A session created after a reset must not come from the old password.
		if latestHash != checkedHash {
			return ErrWrongCredentials
		}
		if err := tx.DeleteExpiredSessions(now); err != nil {
			return err
		}
		return tx.CreateSession(hashToken(session.Token), user.ID, session.ExpiresAt)
	})
	if err != nil {
		return Session{}, model.User{}, err
	}
	return session, user, nil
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

func (s *Service) Me(actor Actor) (model.User, error) {
	if actor.user.ID == 0 {
		return model.User{}, ErrUnauthenticated
	}
	return actor.user, nil
}

func hashToken(token string) []byte {
	hash := sha256.Sum256([]byte(token))
	return hash[:]
}
