package service

import (
	"errors"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func TestMoveChallenge(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	longAgo := time.Unix(1_000_000_000, 0)
	for _, step := range []struct {
		from, to model.ChallengeState
		note     string
		err      error
		events   int
	}{
		{from: "open", to: "stuck", note: "Need a libc", events: 1},
		{from: "open", to: "stuck", note: "Need a libc"},
		{from: "open", to: "doing", err: ErrStateChanged},
		{from: "stuck", to: "stuck", note: "Need a heap leak", events: 1},
		{from: "stuck", to: "closed", note: " ", err: ErrStateNoteRequired},
		{from: "stuck", to: "solved", events: 1},
	} {
		err := s.store.Write(t.Context(), func(tx *store.Tx) error {
			return tx.SetChallengeState(challenge.ID, challenge.State, longAgo, challenge.StateNote)
		})
		if err != nil {
			t.Fatal(err)
		}
		before := len(eventsAfter(t, s, captain, teamID, 0))
		moved, err := s.MoveChallenge(t.Context(), captain, challenge.ID, step.from, step.to, step.note)
		if !errors.Is(err, step.err) {
			t.Errorf("%+v got %v", step, err)
		}
		if kept := moved.StateSince.Equal(longAgo); err == nil && kept != (challenge.State == step.to) {
			t.Errorf("%+v kept the time of the state: %t", step, kept)
		}
		if err == nil && (moved.State != step.to || moved.StateNote != step.note) {
			t.Errorf("%+v left %s %q", step, moved.State, moved.StateNote)
		}
		if added := len(eventsAfter(t, s, captain, teamID, 0)) - before; added != step.events {
			t.Errorf("%+v added %d events", step, added)
		}
		if err == nil {
			challenge = moved
		}
	}
}
