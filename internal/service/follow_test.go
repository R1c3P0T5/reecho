package service

import (
	"context"
	"crypto/rand"
	"errors"
	"iter"
	"sync"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func TestFollowerMissesNoCommit(t *testing.T) {
	const writes = 20
	s := openEmptyService(t)
	captain := withSession(t, s, addUser(t, s, "captain"))
	teamID := addTeam(t, s, captain)
	write := func() {
		draft := model.Competition{TeamID: teamID, Handle: rand.Text(), Name: "CTF"}
		if _, err := s.CreateCompetition(t.Context(), captain, draft); err != nil {
			t.Error(err)
		}
	}

	// Shorter than heartbeatInterval, which would hide a missed commit.
	patience, cancel := context.WithTimeout(t.Context(), 10*time.Second)
	defer cancel()
	// The first events are the team and its captain.
	const last = 2 + 2*writes
	var writing sync.WaitGroup
	defer writing.Wait()
	var seen int64
	for batch, err := range s.FollowTeam(patience, captain, teamID, new(int64(0))) {
		if err != nil {
			t.Fatal(err)
		}
		for _, event := range batch.Events {
			if seen++; event.Seq != seen {
				t.Fatalf("event %d has seq %d", seen, event.Seq)
			}
		}
		if seen == last {
			return
		}
		switch {
		case len(batch.Events) == 0:
		case seen%2 == 0:
			// This commit falls between a read and the wait for the next signal.
			write()
		default:
			writing.Go(write)
		}
	}
	t.Fatalf("the follower stopped at seq %d, want %d", seen, last)
}

func TestClientStreamLimitedByToken(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	inside, outside := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	client, token := addClient(t, s, captain, model.APIToken{TeamID: teamID, Name: "laptop", CompetitionID: &inside.CompetitionID})
	patience, cancel := context.WithTimeout(t.Context(), 10*time.Second)
	defer cancel()
	seen := map[string]bool{}
	var ended error
	for batch, err := range s.FollowTeam(patience, authenticateAPIToken(t, s, token), teamID, new(int64(0))) {
		if ended = err; err != nil {
			break
		}
		for _, event := range batch.Events {
			if event.CompetitionID != nil {
				seen[*event.CompetitionID] = true
			}
		}
		if err := s.RevokeAPIToken(t.Context(), captain, client.ID); err != nil {
			t.Fatal(err)
		}
	}
	if !seen[inside.CompetitionID] || seen[outside.CompetitionID] {
		t.Errorf("the client follows the events of %v", seen)
	}
	if !errors.Is(ended, ErrNotFound) {
		t.Errorf("the stream of a revoked client ended with %v", ended)
	}
}

func withSession(t *testing.T, s *Service, actor Actor) Actor {
	t.Helper()
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		session, err := startSession(tx, actor.user.ID, Actor{})
		actor.tokenHash = hashToken(session.Token)
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return actor
}

func TestFollowerStartsWhereItIs(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := withSession(t, s, addUser(t, s, "captain"))
	teamID := addTeam(t, s, captain)
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		for range maxEventsBehind {
			event := model.Event{TeamID: teamID, Type: model.EventTeamChanged, Data: model.EventData{}, At: tx.Now()}
			event.Actor.User.ID = captain.user.ID
			if err := tx.AddEvent(event); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	// The team and its captain are the first two events.
	const last = maxEventsBehind + 2
	for _, start := range []struct {
		since  *int64
		events int
		reset  bool
	}{
		{since: nil},
		{since: new(int64(1)), reset: true},
		{since: new(int64(2)), events: maxEventsBehind},
		{since: new(int64(last))},
		{since: new(int64(last + 1)), reset: true},
	} {
		for batch, err := range s.FollowTeam(t.Context(), captain, teamID, start.since) {
			if err != nil {
				t.Fatal(err)
			}
			if len(batch.Events) != start.events || batch.Reset != start.reset || batch.Cursor != last {
				t.Errorf("a follower since %v got %d events, reset %t, cursor %d", start.since, len(batch.Events), batch.Reset, batch.Cursor)
			}
			break
		}
	}
}

func TestStreamLimitPerActor(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := withSession(t, s, addUser(t, s, "captain"))
	teamID := addTeam(t, s, captain)
	laptop := clientOf(t, s, captain, teamID, "laptop")
	follow := func(actor Actor) (stop func(), err error) {
		next, stop := iter.Pull2(s.FollowTeam(t.Context(), actor, teamID, nil))
		t.Cleanup(stop)
		_, err, _ = next()
		return stop, err
	}
	var stops []func()
	for range maxStreamsOfActor {
		stop, err := follow(laptop)
		if err != nil {
			t.Fatal(err)
		}
		stops = append(stops, stop)
	}
	if _, err := follow(laptop); !errors.Is(err, ErrTooManyStreams) {
		t.Errorf("stream %d of the client got %v", maxStreamsOfActor+1, err)
	}
	if _, err := follow(captain); err != nil {
		t.Errorf("the owner of a client with %d streams got %v", maxStreamsOfActor, err)
	}
	stops[0]()
	if _, err := follow(laptop); err != nil {
		t.Errorf("a stream after another ended got %v", err)
	}
}
