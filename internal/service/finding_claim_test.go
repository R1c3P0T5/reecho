package service

import (
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// A comment, such as a hint of a captain, is not work on the challenge.
func TestOnlyFindingStartsWork(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	stateAfter := func(err error) model.ChallengeState {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		return stateOf(t, s, captain, challenge.ID)
	}

	_, err := s.AddComment(t.Context(), captain, challenge.ID, nil, "Look at the heap")
	if got := stateAfter(err); got != model.StateOpen {
		t.Errorf("the comment left the challenge %s", got)
	}
	_, err = s.AddFinding(t.Context(), captain, challenge.ID, model.Finding{Title: "Leaks libc"})
	if got := stateAfter(err); got != model.StateDoing {
		t.Errorf("the finding left the challenge %s", got)
	}

	closed := createChallenge(t, s, captain, teamID)
	_, err = s.MoveChallenge(t.Context(), captain, closed.ID, model.StateOpen, model.StateClosed, "Broken")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.AddFinding(t.Context(), captain, closed.ID, model.Finding{Title: "Leaks libc"}); err != nil {
		t.Fatal(err)
	}
	got, _, err := s.Challenge(t.Context(), captain, closed.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Claims) != 0 {
		t.Errorf("the finding claimed a closed challenge %d times", len(got.Claims))
	}
}
