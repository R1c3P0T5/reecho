package service

import (
	"errors"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/store"
)

const firstPassword = "first correct horse"

func openService(t *testing.T, path string) *Service {
	t.Helper()
	s, err := Open(t.Context(), path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	return s
}

func openServiceWithAdmin(t *testing.T) *Service {
	t.Helper()
	s := openService(t, filepath.Join(t.TempDir(), "reecho.db"))
	if _, err := s.CreateFirstUser(t.Context(), "admin", firstPassword); err != nil {
		t.Fatal(err)
	}
	return s
}

func TestCreateFirstUserOnlyOnce(t *testing.T) {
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
	const token = "expired"
	s := openServiceWithAdmin(t)
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		user, _, err := tx.UserByName("admin")
		if err != nil {
			return err
		}
		return tx.CreateSession(hashToken(token), user.ID, time.Now().Add(-time.Minute))
	})
	if err != nil {
		t.Fatal(err)
	}

	actor, err := s.Authenticate(t.Context(), token)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Me(actor); !errors.Is(err, ErrUnauthenticated) {
		t.Errorf("an expired session got %v", err)
	}
}
