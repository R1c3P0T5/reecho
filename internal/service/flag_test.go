package service

import (
	"database/sql"
	"errors"
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func saveFlag(t *testing.T, s *Service, actor Actor, challengeID, text string) model.Flag {
	t.Helper()
	saved, _, err := s.SaveFlag(t.Context(), actor, challengeID, model.FlagWithText{Text: text})
	if err != nil {
		t.Fatal(err)
	}
	return saved.Flag
}

func setState(t *testing.T, s *Service, challengeID string, state model.ChallengeState) {
	t.Helper()
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		return tx.SetChallengeState(challengeID, state, tx.Now(), "Note")
	})
	if err != nil {
		t.Fatal(err)
	}
}

func stateOf(t *testing.T, s *Service, actor Actor, challengeID string) model.ChallengeState {
	t.Helper()
	challenge, _, err := s.Challenge(t.Context(), actor, challengeID)
	if err != nil {
		t.Fatal(err)
	}
	return challenge.State
}

func TestSaveFlagStateChange(t *testing.T) {
	s := openEmptyService(t)
	owner := addUser(t, s, "owner")
	teamID := addTeam(t, s, owner)
	laptop := agentOf(t, s, owner, teamID, "laptop")
	for from, to := range map[model.ChallengeState]model.ChallengeState{
		"open": "review", "doing": "review", "stuck": "review", "review": "review", "solved": "solved", "closed": "closed",
	} {
		challenge := createChallenge(t, s, owner, teamID)
		setState(t, s, challenge.ID, from)
		before := lastSeq(t, s, owner, teamID)
		flag := saveFlag(t, s, laptop, challenge.ID, "EOF{leak}")
		if got := stateOf(t, s, owner, challenge.ID); got != to {
			t.Errorf("a flag moved the challenge from %s to %s, want %s", from, got, to)
		}
		want := []model.EventType{model.EventFlagAdded}
		if from != to {
			want = append(want, model.EventChallengeMoved)
		}
		if got := eventTypes(eventsAfter(t, s, owner, teamID, before)); !slices.Equal(got, want) {
			t.Errorf("a flag in %s added the events %v, want %v", from, got, want)
		}

		setState(t, s, challenge.ID, "doing")
		before = lastSeq(t, s, owner, teamID)
		repeated, created, err := s.SaveFlag(t.Context(), owner, challenge.ID, model.FlagWithText{Text: " EOF{leak} "})
		if err != nil {
			t.Fatal(err)
		}
		if created || repeated.ID != flag.ID || nameOf(repeated.Actor) != "owner / laptop" {
			t.Errorf("the repeated flag is %+v, created %t, want the one of the agent", repeated, created)
		}
		if got := stateOf(t, s, owner, challenge.ID); got != "doing" || lastSeq(t, s, owner, teamID) != before {
			t.Errorf("a repeated flag changed the challenge, which is in %s", got)
		}
	}
}

func TestFlagBasedOn(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
	addFinding(t, s, captain, challenge.ID, "Overflows the heap")
	draft := model.FlagWithText{Text: "EOF{leak}"}
	for _, c := range []struct {
		basedOn []int64
		err     error
	}{{[]int64{3}, ErrInvalidBasedOn}, {[]int64{0}, ErrInvalidBasedOn}, {[]int64{2, 1}, nil}} {
		draft.BasedOn = c.basedOn
		if _, _, err := s.SaveFlag(t.Context(), captain, challenge.ID, draft); !errors.Is(err, c.err) {
			t.Errorf("a flag based on %d got %v, want %v", c.basedOn, err, c.err)
		}
	}
}

func TestFlagFormatMatch(t *testing.T) {
	for _, c := range []struct {
		format, text string
		want         bool
	}{
		{"", "anything", true},
		{"EOF{...}", "EOF{leak}", true},
		{"EOF{...}", "EOF{leak", false},
		{"EOF{...}", "leak", false},
		{"EOF{...}", "XEOF{leak}", false},
		{"EOF{...} or flag{...}", "flag{leak}", true},
		{"The format is EOF{[0-9a-f]{32}}", "EOF{00}", true},
		{"flag{(((", "flag{leak}", true},
		{"32 hexadecimal digits", "leak", true},
		{`^EOF\{.*\}$`, "leak", true},
		{`\w{4}`, "leak", true},
		{`EOF{\w{4}}`, "leak", false},
	} {
		if got := matchesFlagFormat(c.text, c.format); got != c.want {
			t.Errorf("%q matches the format %q: %t", c.text, c.format, got)
		}
	}
}

func TestFlagLimit(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	fill := func(status model.FlagStatus, count int) {
		t.Helper()
		err := s.store.Write(t.Context(), func(tx *store.Tx) error {
			for number := range count {
				flag := model.FlagWithText{Text: fmt.Sprintf("%s %d", status, number)}
				flag.ChallengeID, flag.BasedOn, flag.Actor = challenge.ID, []int64{}, captain.author()
				flag.At, flag.Status = tx.Now(), status
				if _, err := tx.CreateFlag(flag); err != nil {
					return err
				}
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}
	refused := func(text string) {
		t.Helper()
		_, _, err := s.SaveFlag(t.Context(), captain, challenge.ID, model.FlagWithText{Text: text})
		if !errors.Is(err, ErrFlagLimitReached) {
			t.Errorf("a flag over the limit got %v", err)
		}
	}
	fill(model.FlagRejected, maxFlagsOfChallenge-maxUnsubmittedFlagsOfChallenge-1)
	fill(model.FlagUnsubmitted, maxUnsubmittedFlagsOfChallenge-1)
	saveFlag(t, s, captain, challenge.ID, "EOF{last}")
	refused("EOF{over}")

	challenge = createChallenge(t, s, captain, teamID)
	fill(model.FlagRejected, maxFlagsOfChallenge-1)
	saveFlag(t, s, captain, challenge.ID, "EOF{last}")
	refused("EOF{over}")
}

func TestFlagPremiseOverturned(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge, other := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	for _, id := range []string{challenge.ID, other.ID} {
		addFinding(t, s, captain, id, "Leaks a pointer")
		addFinding(t, s, captain, id, "Overflows the heap")
	}
	for version, status := range []model.FindingStatus{model.FindingConfirmed, model.FindingOpen} {
		verdict := model.Verdict{Finding: 2, Status: status, Note: "Tried"}
		if _, err := s.JudgeFinding(t.Context(), captain, challenge.ID, int64(version+1), verdict); err != nil {
			t.Fatal(err)
		}
	}
	for _, c := range []struct {
		challengeID string
		basedOn     []int64
		want        bool
	}{{challenge.ID, []int64{1, 2}, true}, {challenge.ID, []int64{1}, false}, {other.ID, []int64{2}, false}} {
		draft := model.FlagWithText{Text: fmt.Sprintf("EOF{%d}", len(c.basedOn))}
		draft.BasedOn = c.basedOn
		saved, _, err := s.SaveFlag(t.Context(), captain, c.challengeID, draft)
		if err != nil {
			t.Fatal(err)
		}
		if saved.PremiseOverturned != c.want {
			t.Errorf("a flag based on %d has an overturned premise: %t", c.basedOn, saved.PremiseOverturned)
		}
	}
}

func TestSaveFlagIdempotency(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	keyed := captain.WithIdempotencyKey("key")
	first := saveFlag(t, s, keyed, challenge.ID, "EOF{leak}")
	if retried := saveFlag(t, s, keyed, challenge.ID, "EOF{leak}"); retried.ID != first.ID {
		t.Errorf("a retry got flag %s, want %s", retried.ID, first.ID)
	}
	saveFlag(t, s, captain, challenge.ID, "EOF{saved}")
	for _, text := range []string{"EOF{new}", "EOF{saved}"} {
		_, _, err := s.SaveFlag(t.Context(), keyed, challenge.ID, model.FlagWithText{Text: text})
		if !errors.Is(err, ErrIdempotencyKeyReused) {
			t.Errorf("%s with the key of another flag got %v", text, err)
		}
	}
}

func TestSaveFlagClaimRestart(t *testing.T) {
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	started := claimWork(t, s, captain, challenge.ID, "Leak libc")
	setClock(20 * time.Minute)
	saveFlag(t, s, captain, challenge.ID, "EOF{leak}")
	got, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	if want := started.ExpiresAt.Add(20 * time.Minute); !got.Claims[0].ExpiresAt.Equal(want) {
		t.Errorf("the claim expires at %v, want %v", got.Claims[0].ExpiresAt, want)
	}
}

// The entry points log the error of a failed write.
func TestFailedFlagSaveError(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	if _, err := db.ExecContext(t.Context(), "CREATE TRIGGER broken BEFORE INSERT ON flags BEGIN SELECT RAISE(ABORT, 'broken'); END"); err != nil {
		t.Fatal(err)
	}
	_, _, err = s.SaveFlag(t.Context(), captain, challenge.ID, model.FlagWithText{Text: "EOF{leak}"})
	if err == nil || strings.Contains(err.Error(), "leak") {
		t.Errorf("a failed save got %v, want an error without the text", err)
	}
}
