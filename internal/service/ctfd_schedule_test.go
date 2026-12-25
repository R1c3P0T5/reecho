package service

import (
	"context"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/model"
)

func (s syncedTeam) source(t *testing.T) model.PlatformConnection {
	t.Helper()
	source, err := s.CTFdSource(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	return source
}

// syncDueSources is one check of the periodic sync, and returns when its syncs have ended.
func (s syncedTeam) syncDueSources(ctx context.Context, now time.Time) {
	var syncs sync.WaitGroup
	s.startDueSyncs(ctx, now, &syncs, make(chan struct{}, concurrentSyncs))
	syncs.Wait()
}

// syncsAt reports whether the periodic sync reads CTFd at the given time.
func (s syncedTeam) syncsAt(t *testing.T, at time.Time) bool {
	t.Helper()
	before := s.ctfd.Requests()
	s.syncDueSources(t.Context(), at)
	return s.ctfd.Requests() > before
}

func TestPeriodicSyncFollowsCompetitionTimes(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	now := time.Now()
	at := func(minutes int) time.Time { return now.Add(time.Duration(minutes) * time.Minute) }
	_, err := s.UpdateCompetition(t.Context(), s.captain, s.competition.ID, model.CompetitionEdit{
		Version: s.competition.Version, Name: "CTF", StartsAt: new(at(60)), EndsAt: new(at(180)),
	})
	if err != nil {
		t.Fatal(err)
	}

	for _, step := range []struct {
		minutes int
		want    bool
		when    string
	}{
		{59, false, "before the start"},
		{61, true, "after the start"},
		{63, false, "before the interval has passed"},
		{66, true, "after the interval"},
		{179, true, "before the end"},
		{181, false, "after the end, before the interval has passed"},
		{185, true, "once after the end"},
		{191, false, "after a success since the end"},
	} {
		if got := s.syncsAt(t, at(step.minutes)); got != step.want {
			t.Errorf("%s: synced %t, want %t", step.when, got, step.want)
		}
	}
	if board, err := s.Board(t.Context(), s.captain, s.competition.ID); err != nil || len(board.Challenges) != 4 {
		t.Errorf("the periodic sync left %d challenges, %v", len(board.Challenges), err)
	}
	if got := s.eventTypes(t, 0); len(got) == 0 || got[len(got)-1] == "platform_sync_requested by captain" {
		t.Errorf("the periodic sync wrote %q", got)
	}
}

func TestRepeatedFailuresBackOff(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	now := time.Now().Add(time.Minute)
	at := func(minutes int) time.Time { return now.Add(time.Duration(minutes) * time.Minute) }
	status := http.StatusTooManyRequests
	s.ctfd.Override(func(w http.ResponseWriter, _ *http.Request) bool {
		if status == http.StatusTooManyRequests {
			w.Header().Set("Retry-After", "1500")
		}
		w.WriteHeader(status)
		return true
	})

	for _, step := range []struct {
		minutes int
		want    bool
		when    string
	}{
		{0, true, "first"},
		{24, false, "before the 25 minutes that CTFd asked to wait"},
		{25, true, "after the 25 minutes that CTFd asked to wait"},
		{44, false, "before four times the interval"},
		{45, true, "after four times the interval"},
	} {
		if got := s.syncsAt(t, at(step.minutes)); got != step.want {
			t.Errorf("%s: synced %t, want %t", step.when, got, step.want)
		}
		status = http.StatusBadGateway
	}
	for range 10 {
		s.syncsAt(t, s.source(t).NextSyncAt.Add(time.Second))
	}
	if source := s.source(t); source.NextSyncAt.Sub(source.LastFailure.At) > maxSyncDelay {
		t.Errorf("the next sync is %s after the last failure", source.NextSyncAt.Sub(source.LastFailure.At))
	}

	status = http.StatusUnauthorized
	s.syncsAt(t, s.source(t).NextSyncAt.Add(time.Second))
	source := s.source(t)
	if source.NextSyncAt != nil || source.LastFailure.Reason != "credential_rejected" {
		t.Fatalf("after CTFd rejected the credential the source is %+v, %+v", source.NextSyncAt, source.LastFailure)
	}
	if s.syncsAt(t, source.LastFailure.At.Add(24*time.Hour)) {
		t.Error("synced with a credential that CTFd rejected")
	}

	s.ctfd.Override(nil)
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(s.ctfd)); err != nil {
		t.Fatal(err)
	}
	if !s.syncsAt(t, time.Now().Add(time.Second)) || s.source(t).LastFailure != nil {
		t.Errorf("a new credential did not bring the sync back: %+v", s.source(t).LastFailure)
	}
}

func TestPeriodicSyncStopsWithContext(t *testing.T) {
	s := newSyncedTeam(t, baseChallenges()...)
	reached, _ := block(t, s.ctfd)

	ctx, stop := context.WithCancel(t.Context())
	stopped := make(chan struct{})
	go func() {
		defer close(stopped)
		s.SyncCTFdSources(ctx)
	}()
	<-reached
	stop()
	select {
	case <-stopped:
	case <-time.After(5 * time.Second):
		t.Fatal("the sync still runs 5 seconds after the stop")
	}
	if source := s.source(t); source.LastFailure != nil || source.Failures != 0 {
		t.Errorf("the stop counts as the failure %+v", source.LastFailure)
	}
}

func TestRetryAfterIsBounded(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t)
	wait := "7200"
	s.ctfd.Override(func(w http.ResponseWriter, _ *http.Request) bool {
		w.Header().Set("Retry-After", wait)
		w.WriteHeader(http.StatusTooManyRequests)
		return true
	})
	now := time.Now().Truncate(time.Second)
	s.syncDueSources(t.Context(), now)
	if next := s.source(t).NextSyncAt; next == nil || next.Sub(now) != 2*time.Hour {
		t.Errorf("after CTFd asked to wait 2 hours the next sync is at %v", next)
	}
	wait = "864000"
	later := now.Add(3 * time.Hour)
	s.syncDueSources(t.Context(), later)
	if next := s.source(t).NextSyncAt; next == nil || next.Sub(later) != maxRetryAfter {
		t.Errorf("after CTFd asked to wait 10 days the next sync is at %v", next)
	}
}

type panickingTransport struct {
	path     string
	requests *atomic.Int32
}

func (p panickingTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	if !strings.HasPrefix(r.URL.Path, p.path) {
		return http.DefaultTransport.RoundTrip(r)
	}
	p.requests.Add(1)
	panic("made-up failure")
}

func TestInternalErrorPostponesSync(t *testing.T) {
	t.Parallel()
	// A panic while a challenge is read reaches the sync as an error, any other as a panic.
	for _, path := range []string{"/api/v1/challenges/", "/api/v1/"} {
		s := newSyncedTeam(t, baseChallenges()...)
		var requests atomic.Int32
		s.Service.ctfd = &ctfd.Client{HTTP: &http.Client{Transport: panickingTransport{path, &requests}}}
		now := time.Now().Truncate(time.Second)
		s.syncDueSources(t.Context(), now)
		source := s.source(t)
		if requests.Load() == 0 || source.LastFailure == nil || source.LastFailure.Reason != model.CTFdInternalError {
			t.Fatalf("%s: a sync that failed in the server made %d requests and left %+v", path, requests.Load(), source.LastFailure)
		}
		if source.NextSyncAt == nil || source.NextSyncAt.Sub(now) != 10*time.Minute {
			t.Errorf("%s: the next sync is at %v, want twice the interval later", path, source.NextSyncAt)
		}
		before := requests.Load()
		s.syncDueSources(t.Context(), now.Add(dueSourcesCheckInterval))
		if requests.Load() != before {
			t.Errorf("%s: the next check read CTFd again", path)
		}
	}
}
