package service

import (
	"context"
	"database/sql"
	"errors"
	"math"
	"path/filepath"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// systemEvents returns the events of the type, newest first.
func systemEvents(t *testing.T, s *Service, eventType model.SystemEventType) (events []model.SystemEvent) {
	t.Helper()
	err := s.store.Read(t.Context(), func(tx *store.Tx) error {
		all, err := tx.SystemEventsBefore(math.MaxInt64, nil, 1000)
		for _, event := range all {
			if event.Type == eventType {
				events = append(events, event)
			}
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return events
}

func logInAs(t *testing.T, s *Service, name, password string) (actor Actor, token string) {
	t.Helper()
	session, _, err := s.LogIn(t.Context(), Actor{}, name, password)
	if err != nil {
		t.Fatal(err)
	}
	return authenticate(t, s, session.Token), session.Token
}

func authenticate(t *testing.T, s *Service, token string) Actor {
	t.Helper()
	actor, err := s.Authenticate(t.Context(), token, "")
	if err != nil {
		t.Fatal(err)
	}
	return actor
}

func TestOldAddressesAreCleared(t *testing.T) {
	t.Parallel()
	for name, act := range map[string]func(t *testing.T, s *Service, path string){
		"by an event": func(t *testing.T, s *Service, _ string) { logInAs(t, s, "admin", firstPassword) },
		"at start":    func(t *testing.T, _ *Service, path string) { openService(t, path) },
	} {
		t.Run(name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "reecho.db")
			s := openService(t, path)
			if _, err := s.CreateFirstUser(t.Context(), "admin", firstPassword); err != nil {
				t.Fatal(err)
			}
			err := s.store.Write(t.Context(), func(tx *store.Tx) error {
				for _, age := range []time.Duration{addressLifetime + time.Hour, addressLifetime - time.Hour} {
					event := model.SystemEvent{Type: model.EventLoginFailed, Address: new("192.0.2.1"), At: time.Now().Add(-age)}
					if err := tx.AddSystemEvent(event); err != nil {
						return err
					}
				}
				return nil
			})
			if err != nil {
				t.Fatal(err)
			}
			act(t, s, path)

			events := systemEvents(t, s, model.EventLoginFailed)
			if len(events) != 2 {
				t.Fatalf("%d events left, want 2", len(events))
			}
			if events[0].Address == nil {
				t.Error("a recent address is gone")
			}
			if events[1].Address != nil {
				t.Errorf("an old event still has the address %s", *events[1].Address)
			}
		})
	}
}

func TestNothingHappensWithoutEvent(t *testing.T) {
	t.Parallel()
	const newPassword = "third correct horse"
	path := filepath.Join(t.TempDir(), "reecho.db")
	s, actor, token := openServiceWithReadyAdmin(t, path)
	// A password change would end this one.
	_, otherToken := logInAs(t, s, "admin", secondPassword)
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	if _, err := db.ExecContext(t.Context(), "DROP TABLE system_events"); err != nil {
		t.Fatal(err)
	}

	for name, attempt := range map[string]func() error{
		"login": func() error {
			_, _, err := s.LogIn(t.Context(), Actor{}, "admin", secondPassword)
			return err
		},
		"failed login": func() error {
			_, _, err := s.LogIn(t.Context(), Actor{}, "admin", "wrong")
			return err
		},
		"password change": func() error { return s.ChangePassword(t.Context(), actor, secondPassword, newPassword) },
		"failed password change": func() error {
			return s.ChangePassword(t.Context(), actor, "wrong", newPassword)
		},
		"name change": func() error {
			_, err := s.ChangeName(t.Context(), actor, "renamed", secondPassword)
			return err
		},
		"failed name change": func() error {
			_, err := s.ChangeName(t.Context(), actor, "renamed", "wrong")
			return err
		},
		"password reset": func() error {
			_, err := s.ResetPassword(t.Context(), "admin", newPassword)
			return err
		},
		"logout": func() error { return s.LogOut(t.Context(), actor) },
	} {
		if err := attempt(); err == nil || errors.Is(err, ErrWrongCredentials) || errors.Is(err, ErrWrongPassword) {
			t.Errorf("a %s without its event got %v", name, err)
		}
		if !authenticate(t, s, token).LoggedIn() || !authenticate(t, s, otherToken).LoggedIn() {
			t.Fatalf("a %s without its event ended a session", name)
		}
	}
}

func TestSessionEndsOnce(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	actor, _ := logInAs(t, s, "admin", firstPassword)
	for range 2 {
		if err := s.LogOut(t.Context(), actor); err != nil {
			t.Fatal(err)
		}
	}
	if got := len(systemEvents(t, s, model.EventLoggedOut)); got != 1 {
		t.Errorf("one session left %d logout events", got)
	}
}

func TestDisconnectLeavesFailedLogin(t *testing.T) {
	s := openServiceWithAdmin(t)
	// The disconnect has to come while the password is hashed.
	s.hashParams = defaultHashParams
	ctx, disconnect := context.WithCancel(t.Context())
	go func() {
		defer disconnect()
		for len(s.hashSlots) == 0 && t.Context().Err() == nil {
			time.Sleep(time.Millisecond)
		}
	}()
	if _, _, err := s.LogIn(ctx, Actor{}, "nobody", "wrong"); !errors.Is(err, ErrWrongCredentials) {
		t.Errorf("a login that disconnects got %v", err)
	}
	if got := len(systemEvents(t, s, model.EventLoginFailed)); got != 1 {
		t.Errorf("a login that disconnects left %d events, want 1", got)
	}
}

func TestInvalidNewPasswordHidesCurrentOne(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	actor, _ := logInAs(t, s, "admin", firstPassword)
	for _, current := range []string{firstPassword, "wrong"} {
		if err := s.ChangePassword(t.Context(), actor, current, "short"); !errors.Is(err, ErrInvalidPassword) {
			t.Errorf("current password %q got %v", current, err)
		}
	}
}
