package service

import (
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/store"
)

func TestUserAgentNamesBrowserAndSystem(t *testing.T) {
	t.Parallel()
	const webKit = " AppleWebKit/537.36 (KHTML, like Gecko) "
	for userAgent, want := range map[string][2]string{
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64)" + webKit + "Chrome/141.0 Safari/537.36 Edg/141.0": {"Edge", "Windows"},
		"Mozilla/5.0 (Linux; Android 10; K)" + webKit + "Chrome/141.0 Mobile Safari/537.36":           {"Chrome", "Android"},
		"Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)" + webKit + "Chrome/141.0 Safari/537.36":            {"Chrome", "ChromeOS"},
		"Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X)" + webKit + "Version/18.6 Safari/604": {"Safari", "iOS"},
		"Mozilla/5.0 (X11; Linux x86_64; rv:143.0) Gecko/20100101 Firefox/143.0":                      {"Firefox", "Linux"},
		"curl/8.15.0": {"", ""},
		"":            {"", ""},
	} {
		got := [2]string{productIn(userAgent, browsers), productIn(userAgent, systems)}
		if got != want {
			t.Errorf("%q reads as %q, want %q", userAgent, got, want)
		}
	}
}

func TestSessionUseRecordedOncePerInterval(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	start := time.Now().Truncate(time.Second)
	now := start
	s.store.Now = func() time.Time { return now }
	session, _, err := s.LogIn(t.Context(), Actor{}, "admin", firstPassword)
	if err != nil {
		t.Fatal(err)
	}
	for _, use := range []struct{ after, recorded time.Duration }{
		{useRecordInterval - time.Second, 0},
		{useRecordInterval, useRecordInterval},
		{2*useRecordInterval - time.Second, useRecordInterval},
	} {
		now = start.Add(use.after)
		if _, err := s.Authenticate(t.Context(), session.Token, ""); err != nil {
			t.Fatal(err)
		}
		s.sessionUses.writes.Wait()
		var got *time.Time
		err := s.store.Read(t.Context(), func(tx *store.Tx) (err error) {
			_, got, err = tx.UserBySession(hashToken(session.Token), tx.Now())
			return err
		})
		if err != nil {
			t.Fatal(err)
		}
		if want := start.Add(use.recorded); got == nil || !got.Equal(want) {
			t.Errorf("a request %s after the login left the last use at %v, want %v", use.after, got, want)
		}
	}
}

// An ended session that could still write could end the one that ended it.
func TestEndedSessionEndsNoOthers(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	logIn := func() Actor {
		session, _, err := s.LogIn(t.Context(), Actor{}, "admin", firstPassword)
		if err != nil {
			t.Fatal(err)
		}
		actor, err := s.Authenticate(t.Context(), session.Token, "")
		if err != nil {
			t.Fatal(err)
		}
		actor.user.PasswordChangeRequired = false
		return actor
	}
	owner, other := logIn(), logIn()
	// Both requests authenticated before either wrote.
	if err := s.EndOtherSessions(t.Context(), owner); err != nil {
		t.Fatal(err)
	}
	if err := s.EndOtherSessions(t.Context(), other); !errors.Is(err, ErrUnauthenticated) {
		t.Errorf("an ended session ending the others got %v", err)
	}
}

func TestAuthenticateDoesNotWaitForWrites(t *testing.T) {
	s := openServiceWithAdmin(t)
	session, _, err := s.LogIn(t.Context(), Actor{}, "admin", firstPassword)
	if err != nil {
		t.Fatal(err)
	}
	later := time.Now().Add(useRecordInterval)
	s.store.Now = func() time.Time { return later }
	locked, release := make(chan struct{}), make(chan struct{})
	var holder sync.WaitGroup
	holder.Go(func() {
		err := s.store.Write(t.Context(), func(*store.Tx) error {
			close(locked)
			<-release
			return nil
		})
		if err != nil {
			t.Error(err)
		}
	})
	unlock := sync.OnceFunc(func() { close(release) })
	defer holder.Wait()
	defer unlock()
	<-locked
	// Unlocks for an Authenticate that waits, so that the test fails and does not hang.
	watchdog := time.AfterFunc(2*time.Second, unlock)
	if _, err := s.Authenticate(t.Context(), session.Token, ""); err != nil {
		t.Fatal(err)
	}
	if !watchdog.Stop() {
		t.Error("authenticate waited for the write lock")
	}
}
