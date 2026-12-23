package service

import (
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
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
