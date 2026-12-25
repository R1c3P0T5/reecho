package service

import (
	"errors"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestEveryReadAgreesOnDoing(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	before, err := s.Board(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	claimWork(t, s, captain, challenge.ID, "Leak libc")

	for _, at := range []struct {
		since time.Duration
		want  model.ChallengeState
	}{{0, model.StateDoing}, {5 * time.Hour, model.StateOpen}} {
		setClock(at.since)
		got, _, err := s.Challenge(t.Context(), captain, challenge.ID)
		if err != nil {
			t.Fatal(err)
		}
		board, err := s.Board(t.Context(), captain, challenge.CompetitionID)
		if err != nil {
			t.Fatal(err)
		}
		changes, err := s.Changes(t.Context(), captain, challenge.CompetitionID, before.Cursor)
		if err != nil {
			t.Fatal(err)
		}
		if got.State != at.want || board.Challenges[0].State != at.want {
			t.Errorf("after %v the challenge is %s and the board says %s, want %s",
				at.since, got.State, board.Challenges[0].State, at.want)
		}
		// Without the end of the claim, the age of open would reach back to before the work.
		if at.want == model.StateOpen && !got.StateSince.Equal(got.Claims[0].ExpiresAt) {
			t.Errorf("the challenge is open since %v, want %v", got.StateSince, got.Claims[0].ExpiresAt)
		}
		if state := *changes.Challenges[0].FromState; state != at.want {
			t.Errorf("after %v the digest says %s, want %s", at.since, state, at.want)
		}
	}
}

func TestMoveToOpenKeepsClaimsOfOthers(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	claimWork(t, s, captain, challenge.ID, "Leak libc")
	claimWork(t, s, member, challenge.ID, "Find the gadget")
	stuck := createChallenge(t, s, captain, teamID)
	claimWork(t, s, captain, stuck.ID, "")
	if _, err := s.MoveChallenge(t.Context(), member, stuck.ID, model.StateDoing, model.StateStuck, ""); err != nil {
		t.Fatal(err)
	}
	_, err := s.MoveChallenge(t.Context(), member, stuck.ID, model.StateStuck, model.StateOpen, "")
	if !errors.Is(err, ErrOthersWorking) {
		t.Errorf("a member moved a stuck card of others to open with error %v", err)
	}

	_, err = s.MoveChallenge(t.Context(), member, challenge.ID, model.StateDoing, model.StateOpen, "")
	if !errors.Is(err, ErrOthersWorking) {
		t.Errorf("a member moved the card of others with error %v", err)
	}
	got, err := s.MoveChallenge(t.Context(), captain, challenge.ID, model.StateDoing, model.StateOpen, "")
	if err != nil {
		t.Fatal(err)
	}
	if got.State != model.StateOpen {
		t.Errorf("the captain moved the challenge and it reads %s", got.State)
	}
}

func TestMoveFromOpenOrDoing(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	for _, test := range []struct {
		name     string
		expired  bool
		from, to model.ChallengeState
		want     error
	}{
		{"claim ran out", true, model.StateDoing, model.StateStuck, nil},
		{"claimed since the read", false, model.StateOpen, model.StateStuck, nil},
		{"already open", true, model.StateDoing, model.StateOpen, nil},
		{"already doing", false, model.StateOpen, model.StateDoing, nil},
		{"doing again", true, model.StateDoing, model.StateDoing, nil},
		{"claims not seen", false, model.StateOpen, model.StateOpen, ErrStateChanged},
		{"another state", false, model.StateStuck, model.StateReview, ErrStateChanged},
	} {
		setClock(0)
		challenge := createChallenge(t, s, captain, teamID)
		claimWork(t, s, captain, challenge.ID, "")
		if test.expired {
			setClock(5 * time.Hour)
		}
		_, err := s.MoveChallenge(t.Context(), captain, challenge.ID, test.from, test.to, "A new note")
		if !errors.Is(err, test.want) {
			t.Errorf("%s: moved from %s to %s with error %v, want %v", test.name, test.from, test.to, err, test.want)
		}
	}
}
