package service

import (
	"errors"
	"net/netip"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/alexedwards/argon2id"

	"github.com/R1c3P0T5/reecho/internal/databasetest"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const firstPassword = "first correct horse"

// A hash of the real cost takes most of the time of a test.
var cheapPasswordHash = &argon2id.Params{Memory: 8, Iterations: 1, Parallelism: 1, SaltLength: 16, KeyLength: 32}

func openService(t *testing.T, path string) *Service {
	t.Helper()
	databasetest.Create(t, path)
	s, err := Open(t.Context(), Config{
		DatabasePath:  path,
		AttachmentDir: filepath.Join(filepath.Dir(path), "attachments"),
		KeyPath:       filepath.Join(filepath.Dir(path), "server.key"),
		CTFdNetworks:  []netip.Prefix{netip.MustParsePrefix("127.0.0.0/8")},
		PasswordHash:  cheapPasswordHash,
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	return s
}

func openEmptyService(t *testing.T) *Service {
	t.Helper()
	return openService(t, filepath.Join(t.TempDir(), "reecho.db"))
}

func openServiceWithAdmin(t *testing.T) *Service {
	t.Helper()
	s := openEmptyService(t)
	if _, err := s.CreateFirstUser(t.Context(), "admin", firstPassword); err != nil {
		t.Fatal(err)
	}
	return s
}

func TestCreateFirstUserOnlyOnce(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "reecho.db")
	var created atomic.Int32
	var servers sync.WaitGroup
	for _, name := range []string{"one", "two"} {
		s := openService(t, path)
		servers.Go(func() {
			ok, err := s.CreateFirstUser(t.Context(), name, firstPassword)
			if err != nil {
				t.Error(err)
			}
			if ok {
				created.Add(1)
			}
		})
	}
	servers.Wait()
	if got := created.Load(); got != 1 {
		t.Errorf("%d servers created an account, want 1", got)
	}
}

func TestExpiredSessionIsRefused(t *testing.T) {
	t.Parallel()
	const token = "expired"
	s := openServiceWithAdmin(t)
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		user, _, err := tx.UserByName("admin")
		if err != nil {
			return err
		}
		return tx.CreateSession(hashToken(token), user.ID, model.Session{}, time.Now().Add(-time.Minute))
	})
	if err != nil {
		t.Fatal(err)
	}

	actor, err := s.Authenticate(t.Context(), token, "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Me(t.Context(), actor); !errors.Is(err, ErrUnauthenticated) {
		t.Errorf("an expired session got %v", err)
	}
}

func TestPasswordChangeRequiredBlocksActions(t *testing.T) {
	t.Parallel()
	actor := Actor{user: model.User{ID: "user", PasswordChangeRequired: true}}
	if err := authorize(actor, createTeam, noRole); !errors.Is(err, ErrPasswordChangeRequired) {
		t.Errorf("an action before the password change got %v", err)
	}
	if _, err := new(Service).ChangeName(t.Context(), actor, "renamed", ""); !errors.Is(err, ErrPasswordChangeRequired) {
		t.Errorf("a name change before the password change got %v", err)
	}
}

func TestWriteAfterSessionEndRefused(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain, guest := addUser(t, s, "captain"), addUser(t, s, "guest")
	teamID := addTeam(t, s, captain)
	invite := addInvite(t, s, captain, teamID)
	challenge := createChallenge(t, s, captain, teamID)
	upload, err := s.StartUpload(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer upload.Close()
	if err := upload.Receive("file", strings.NewReader("content")); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"captain", "guest"} {
		if _, err := s.ResetPassword(t.Context(), name, firstPassword); err != nil {
			t.Fatal(err)
		}
	}
	// Every request authenticated before the reset.
	for operation, write := range map[string]func() error{
		"create invite": func() error {
			_, _, err := s.CreateInvite(t.Context(), captain,
				model.Invite{TeamID: teamID, UsesLeft: 1, ExpiresAt: time.Now().Add(time.Hour)})
			return err
		},
		"create team": func() error {
			_, err := s.CreateTeam(t.Context(), captain, model.Team{Handle: "second", Name: "Second"})
			return err
		},
		"join team": func() error {
			_, err := s.JoinTeam(t.Context(), guest, invite)
			return err
		},
		"add attachment": func() error {
			_, _, err := upload.Add(t.Context(), model.SourceTeam)
			return err
		},
	} {
		if err := write(); !errors.Is(err, ErrUnauthenticated) {
			t.Errorf("%s after the end of the session got %v", operation, err)
		}
	}
}

func TestNewPasswordEndsSessions(t *testing.T) {
	t.Parallel()
	const changedPassword, resetPassword = "second correct horse", "third correct horse"
	s := openServiceWithAdmin(t)
	logIn := func(password string) string {
		session, _, err := s.LogIn(t.Context(), Actor{}, "admin", password)
		if err != nil {
			t.Fatal(err)
		}
		return session.Token
	}
	expect := func(when, token string, want error) {
		t.Helper()
		actor, err := s.Authenticate(t.Context(), token, "")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := s.Me(t.Context(), actor); !errors.Is(err, want) {
			t.Errorf("%s: got %v, want %v", when, err, want)
		}
	}

	own, other := logIn(firstPassword), logIn(firstPassword)
	actor, err := s.Authenticate(t.Context(), own, "")
	if err != nil {
		t.Fatal(err)
	}
	if err := s.ChangePassword(t.Context(), actor, firstPassword, changedPassword); err != nil {
		t.Fatal(err)
	}
	expect("own session after change", own, nil)
	expect("other session after change", other, ErrUnauthenticated)

	if _, err := s.ResetPassword(t.Context(), "admin", resetPassword); err != nil {
		t.Fatal(err)
	}
	expect("own session after reset", own, ErrUnauthenticated)
}
