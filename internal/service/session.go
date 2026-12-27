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
	user model.User
	// apiToken is nil when the user acts.
	apiToken  *model.APIToken
	tokenHash []byte
	address   string
	// userAgent is the User-Agent of the request, which only a login reads.
	userAgent      string
	idempotencyKey string
	// system is set instead of the user for changes that the server makes. It passes no permission check.
	system model.System
}

var ctfdSync = Actor{system: model.SystemSync}

type Session struct {
	Token     string
	ExpiresAt time.Time
}

func (s *Service) LogIn(
	ctx context.Context, actor Actor, name, password string,
) (session Session, account model.Account, err error) {
	user, checkedHash, err := s.checkCredentials(ctx, name, password)
	if err == nil {
		session, account, err = s.completeLogIn(ctx, actor, name, checkedHash)
	}
	switch {
	case errors.Is(err, ErrWrongCredentials):
		err = s.recordRefusal(ctx, actor, model.EventLoginFailed, user, err)
	case errors.Is(err, ErrAccountDisabled):
		err = s.recordRefusal(ctx, actor, model.EventLoginRefusedDisabled, user, err)
	}
	return session, account, err
}

func (s *Service) completeLogIn(
	ctx context.Context, actor Actor, name, checkedHash string,
) (session Session, account model.Account, err error) {
	err = s.write(ctx, func(tx *store.Tx) error {
		user, latestHash, err := tx.UserByName(name)
		// The account got another name after the check.
		if errors.Is(err, store.ErrNotFound) {
			return ErrWrongCredentials
		}
		if err != nil {
			return err
		}
		// A session created after a reset must not come from the old password.
		if latestHash != checkedHash {
			return ErrWrongCredentials
		}
		// Only who knows the password learns this.
		if user.Disabled {
			return ErrAccountDisabled
		}
		if session, err = startSession(tx, user.ID, actor); err != nil {
			return err
		}
		if err := recordAccount(tx, Actor{user: user, address: actor.address}, model.EventLoggedIn, user); err != nil {
			return err
		}
		account, err = accountOf(tx, user)
		return err
	})
	return session, account, err
}

// WithUserAgent sets what a login tells about the client.
func (a Actor) WithUserAgent(userAgent string) Actor {
	a.userAgent = userAgent
	return a
}

// startSession records what the actor of the request tells about itself.
func startSession(tx *store.Tx, userID string, actor Actor) (Session, error) {
	now := tx.Now()
	if err := tx.DeleteExpiredSessions(now); err != nil {
		return Session{}, err
	}
	session := Session{Token: newToken(), ExpiresAt: now.Add(sessionLifetime)}
	details := model.Session{
		Browser: productIn(actor.userAgent, browsers),
		System:  productIn(actor.userAgent, systems),
	}
	if actor.address != "" {
		details.Address = &actor.address
	}
	return session, tx.CreateSession(hashToken(session.Token), userID, details, session.ExpiresAt)
}

// checkCredentials returns the account of a wrong password too, and the zero user for an unknown name.
func (s *Service) checkCredentials(
	ctx context.Context, name, password string,
) (user model.User, passwordHash string, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		user, passwordHash, err = tx.UserByName(name)
		return err
	})
	if errors.Is(err, store.ErrNotFound) {
		// Takes as long as checking a password, so the time does not reveal which names exist.
		if _, err := s.hashPassword(ctx, password); err != nil {
			return model.User{}, "", err
		}
		return model.User{}, "", ErrWrongCredentials
	}
	if err != nil {
		return model.User{}, "", err
	}
	matches, err := s.matchPassword(ctx, password, passwordHash)
	if err != nil {
		return model.User{}, "", err
	}
	if !matches {
		return user, "", ErrWrongCredentials
	}
	return user, passwordHash, nil
}

func (s *Service) LogOut(ctx context.Context, actor Actor) error {
	if !actor.LoggedIn() {
		return nil
	}
	if err := authorize(actor, logOut, noRole); err != nil {
		return err
	}
	err := s.write(ctx, func(tx *store.Tx) error {
		if err := tx.DeleteSession(actor.tokenHash); err != nil {
			return err
		}
		return recordAccount(tx, actor, model.EventLoggedOut, actor.user)
	})
	// Another request ended the session first.
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	return err
}

func (a Actor) LoggedIn() bool { return a.user.ID != "" }

// UserID is the ID of the user, for a client that of its owner.
func (a Actor) UserID() string { return a.user.ID }

// TeamID is the team of the token, and empty when the user acts.
func (a Actor) TeamID() string {
	if a.apiToken == nil {
		return ""
	}
	return a.apiToken.TeamID
}

// ReadOnly is true for a client whose token cannot write.
func (a Actor) ReadOnly() bool { return a.apiToken != nil && a.apiToken.ReadOnly }

// Wrote is true for a client only on what it wrote itself, not on what its owner wrote.
func (a Actor) Wrote(author model.Actor) bool { return author.Is(a.author()) }

// author is the actor as changes name them.
func (a Actor) author() model.Actor {
	author := model.Actor{User: model.UserIdentity{ID: a.user.ID, Name: a.user.Name}, System: a.system}
	if a.apiToken != nil {
		author.Client = &model.Client{ID: a.apiToken.ID, Name: a.apiToken.Name}
	}
	return author
}

// owns is true for a user on the objects of their clients, and false for a client on those of its owner.
func (a Actor) owns(author model.Actor) bool {
	return author.Is(a.author()) || a.apiToken == nil && author.User.ID == a.user.ID
}

// competitionScope is nil when the actor reaches every competition of the team.
func (a Actor) competitionScope() *string {
	if a.apiToken == nil {
		return nil
	}
	return a.apiToken.CompetitionID
}

func (a Actor) reaches(competitionID string) bool {
	scope := a.competitionScope()
	return scope == nil || *scope == competitionID
}

// Authenticate takes the address that the request comes from, or none.
func (s *Service) Authenticate(ctx context.Context, sessionToken, address string) (Actor, error) {
	if sessionToken == "" {
		return Actor{address: address}, nil
	}
	actor := Actor{tokenHash: hashToken(sessionToken), address: address}
	var lastUsed *time.Time
	var now time.Time
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		now = tx.Now()
		actor.user, lastUsed, err = tx.UserBySession(actor.tokenHash, now)
		return err
	})
	if errors.Is(err, store.ErrNotFound) {
		return Actor{address: address}, nil
	}
	if err == nil && needsUseRecord(lastUsed, now) {
		s.recordSessionUse(actor, now)
	}
	return actor, err
}

// currentUser reads the session again, because it can end after the request has started.
// For a client, roleInTeam checks the token.
func currentUser(tx *store.Tx, actor Actor) (model.User, error) {
	if actor.apiToken != nil {
		return actor.user, nil
	}
	user, _, err := tx.UserBySession(actor.tokenHash, tx.Now())
	if errors.Is(err, store.ErrNotFound) {
		return model.User{}, ErrUnauthenticated
	}
	return user, err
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
	if err != nil {
		return model.Account{}, err
	}
	profile, err := tx.Profile(user.ID)
	if err != nil {
		return model.Account{}, err
	}
	picture, err := tx.Picture(user.ID)
	return model.Account{User: user, Profile: profile, Picture: picture, Teams: teams}, err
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
