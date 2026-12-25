package service

import (
	"database/sql"
	"errors"
	"fmt"
	"maps"
	"path/filepath"
	"slices"
	"strings"
	"sync"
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
	t.Parallel()
	s := openEmptyService(t)
	owner := addUser(t, s, "owner")
	teamID := addTeam(t, s, owner)
	laptop := clientOf(t, s, owner, teamID, "laptop")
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
			t.Errorf("the repeated flag is %+v, created %t, want the one of the client", repeated, created)
		}
		if got := stateOf(t, s, owner, challenge.ID); got != "doing" || lastSeq(t, s, owner, teamID) != before {
			t.Errorf("a repeated flag changed the challenge, which is in %s", got)
		}
	}
}

func TestFlagBasedOn(t *testing.T) {
	t.Parallel()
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
	t.Parallel()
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

func TestFlagOrderAfterClockSetBack(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	var want []string
	for number := range 3 {
		setClock(time.Duration(-number) * time.Second)
		want = append(want, saveFlag(t, s, captain, challenge.ID, fmt.Sprintf("EOF{%d}", number)).ID)
	}
	withText, err := s.Flags(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	shown, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	var listed, inChallenge []string
	for i := range want {
		listed, inChallenge = append(listed, withText[i].ID), append(inChallenge, shown.Flags[i].ID)
	}
	if !slices.Equal(listed, want) || !slices.Equal(inChallenge, want) {
		t.Errorf("the flags are listed as %q and %q, want %q", listed, inChallenge, want)
	}
}

func TestFlagLimit(t *testing.T) {
	t.Parallel()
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
	t.Parallel()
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
	t.Parallel()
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
	t.Parallel()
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
	t.Parallel()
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

func TestJudgeFlagStateChange(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	type status = model.FlagStatus
	for _, c := range []struct {
		// other is the status of the second flag of the challenge.
		from, to, other status
		state, want     model.ChallengeState
	}{
		{from: "unsubmitted", to: "accepted", other: "unsubmitted", state: "review", want: "solved"},
		{from: "unsubmitted", to: "accepted", other: "rejected", state: "closed", want: "solved"},
		{from: "unsubmitted", to: "accepted", other: "accepted", state: "solved", want: "solved"},
		{from: "unsubmitted", to: "rejected", other: "rejected", state: "review", want: "open"},
		{from: "unsubmitted", to: "rejected", other: "unsubmitted", state: "review", want: "review"},
		{from: "unsubmitted", to: "rejected", other: "rejected", state: "stuck", want: "stuck"},
		{from: "unsubmitted", to: "rejected", other: "accepted", state: "solved", want: "solved"},
		{from: "accepted", to: "unsubmitted", other: "rejected", state: "solved", want: "review"},
		{from: "accepted", to: "unsubmitted", other: "accepted", state: "solved", want: "solved"},
		{from: "accepted", to: "unsubmitted", other: "rejected", state: "closed", want: "closed"},
		{from: "rejected", to: "unsubmitted", other: "rejected", state: "doing", want: "review"},
		{from: "rejected", to: "unsubmitted", other: "rejected", state: "solved", want: "solved"},
	} {
		challenge := createChallenge(t, s, captain, teamID)
		flag, other := saveFlag(t, s, captain, challenge.ID, "EOF{leak}"), saveFlag(t, s, captain, challenge.ID, "EOF{heap}")
		err := s.store.Write(t.Context(), func(tx *store.Tx) error {
			for id, status := range map[string]status{flag.ID: c.from, other.ID: c.other} {
				if err := tx.JudgeFlag(id, status, captain.author().User, tx.Now(), "Earlier"); err != nil {
					return err
				}
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
		setState(t, s, challenge.ID, c.state)
		before := lastSeq(t, s, captain, teamID)

		// The second request repeats the first.
		for range 2 {
			judged, err := s.JudgeFlag(t.Context(), captain, flag.ID, c.from, c.to, "Checked")
			if err != nil {
				t.Fatal(err)
			}
			if judged.Status != c.to || judged.Judgment.Note != "Checked" {
				t.Errorf("%+v left the flag %+v", c, judged)
			}
		}
		if got := stateOf(t, s, captain, challenge.ID); got != c.want {
			t.Errorf("%+v left the challenge in %s", c, got)
		}
		want := []model.EventType{model.EventFlagJudged}
		if c.state != c.want {
			want = append(want, model.EventChallengeMoved)
		}
		if got := eventTypes(eventsAfter(t, s, captain, teamID, before)); !slices.Equal(got, want) {
			t.Errorf("%+v added the events %v, want %v", c, got, want)
		}
	}
}

func TestJudgeFlagClaimRestart(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	flag := saveFlag(t, s, captain, challenge.ID, "EOF{leak}")
	started := claimWork(t, s, captain, challenge.ID, "Leak libc")
	setClock(20 * time.Minute)
	if _, err := s.JudgeFlag(t.Context(), captain, flag.ID, "unsubmitted", "rejected", ""); err != nil {
		t.Fatal(err)
	}
	got, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	if want := started.ExpiresAt.Add(20 * time.Minute); !got.Claims[0].ExpiresAt.Equal(want) {
		t.Errorf("the claim expires at %v, want %v", got.Claims[0].ExpiresAt, want)
	}
}

// A note can hold a flag.
func TestFlagJudgedEventData(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	flag := saveFlag(t, s, captain, createChallenge(t, s, captain, teamID).ID, "EOF{leak}")
	before := lastSeq(t, s, captain, teamID)
	if _, err := s.JudgeFlag(t.Context(), captain, flag.ID, "unsubmitted", "rejected", "Try EOF{heap}"); err != nil {
		t.Fatal(err)
	}
	judged := eventsAfter(t, s, captain, teamID, before)[0]
	want := model.EventData{"flag": flag.ID, "from": "unsubmitted", "to": "rejected"}
	if judged.Type != model.EventFlagJudged || !maps.Equal(judged.Data, want) {
		t.Errorf("the judgment added the event %s with %v, want %v", judged.Type, judged.Data, want)
	}
}

func TestAcceptedFlagEndsClaims(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	claimWork(t, s, captain, challenge.ID, "Leak libc")
	flag := saveFlag(t, s, captain, challenge.ID, "EOF{leak}")
	if _, err := s.JudgeFlag(t.Context(), captain, flag.ID, "unsubmitted", "accepted", ""); err != nil {
		t.Fatal(err)
	}
	solved, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	if reason := solved.Claims[0].EndReason; reason == nil || *reason != "solved" {
		t.Errorf("the claim on the solved challenge is %+v", solved.Claims[0])
	}
}

func TestInvalidFlagJudgment(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	laptop := clientOf(t, s, captain, teamID, "laptop")
	flag := saveFlag(t, s, captain, createChallenge(t, s, captain, teamID).ID, "EOF{leak}")
	for _, c := range []struct {
		actor    Actor
		from, to model.FlagStatus
		err      error
	}{
		{laptop, "unsubmitted", "accepted", ErrForbidden},
		{captain, "unsubmitted", "unsubmitted", ErrInvalidFlagStatus},
		{captain, "accepted", "rejected", ErrInvalidFlagStatus},
		{captain, "unsubmitted", "solved", ErrInvalidFlagStatus},
		{captain, "rejected", "unsubmitted", ErrFlagChanged},
	} {
		if _, err := s.JudgeFlag(t.Context(), c.actor, flag.ID, c.from, c.to, ""); !errors.Is(err, c.err) {
			t.Errorf("a judgment from %s to %s got %v, want %v", c.from, c.to, err, c.err)
		}
	}
}

func TestConcurrentFlagJudgments(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	flag := saveFlag(t, s, captain, createChallenge(t, s, captain, teamID).ID, "EOF{leak}")
	before := lastSeq(t, s, captain, teamID)
	errs := make([]error, 2)
	var judges sync.WaitGroup
	for i, judge := range []Actor{captain, member} {
		judges.Go(func() { _, errs[i] = s.JudgeFlag(t.Context(), judge, flag.ID, "unsubmitted", "accepted", "") })
	}
	judges.Wait()
	if (errs[0] == nil) == (errs[1] == nil) || !errors.Is(errors.Join(errs...), ErrFlagChanged) {
		t.Errorf("two judges got %v, want one %v", errs, ErrFlagChanged)
	}
	want := []model.EventType{model.EventFlagJudged, model.EventChallengeMoved}
	if got := eventTypes(eventsAfter(t, s, captain, teamID, before)); !slices.Equal(got, want) {
		t.Errorf("two judges added the events %v, want %v", got, want)
	}
}

func TestFlagJudgmentHistory(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	flag := saveFlag(t, s, captain, createChallenge(t, s, captain, addTeam(t, s, captain)).ID, "EOF{leak}")
	for _, c := range []struct{ from, to model.FlagStatus }{{"unsubmitted", "rejected"}, {"rejected", "unsubmitted"}, {"unsubmitted", "accepted"}} {
		judged, err := s.JudgeFlag(t.Context(), captain, flag.ID, c.from, c.to, "Now "+string(c.to))
		if err != nil {
			t.Fatal(err)
		}
		if judged.Judgment.Note != "Now "+string(c.to) {
			t.Errorf("the latest judgment is %+v", judged.Judgment)
		}
	}
	got := queryStrings(t, path, "SELECT status || ': ' || note FROM flag_judgments ORDER BY number")
	want := []string{"rejected: Now rejected", "unsubmitted: Now unsubmitted", "accepted: Now accepted"}
	if !slices.Equal(got, want) {
		t.Errorf("the judgments are %q, want %q", got, want)
	}
}

func TestBoardFlagCounts(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	start := s.store.Now()
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	laptop := clientOf(t, s, captain, teamID, "laptop")
	challenge := createChallenge(t, s, captain, teamID)
	for _, name := range []string{"Judged", "None"} {
		addChallenge(t, s, captain, challenge.CompetitionID, name)
	}
	judge := func(flag model.Flag, from, to model.FlagStatus) {
		t.Helper()
		if _, err := s.JudgeFlag(t.Context(), captain, flag.ID, from, to, ""); err != nil {
			t.Fatal(err)
		}
	}
	returned := saveFlag(t, s, captain, challenge.ID, "EOF{returned}")
	judge(returned, "unsubmitted", "rejected")
	setClock(time.Minute)
	saveFlag(t, s, laptop, challenge.ID, "EOF{oldest}")
	judge(saveFlag(t, s, captain, challenge.ID, "EOF{accepted}"), "unsubmitted", "accepted")
	setClock(time.Hour)
	judge(returned, "rejected", "unsubmitted")
	saveFlag(t, s, captain, createChallenge(t, s, captain, teamID).ID, "EOF{elsewhere}")

	board, err := s.Board(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	judge(saveFlag(t, s, captain, board.Challenges[1].ID, "EOF{judged}"), "unsubmitted", "rejected")
	if board, err = s.Board(t.Context(), captain, challenge.CompetitionID); err != nil {
		t.Fatal(err)
	}
	flags := board.Challenges[0].Flags
	oldest := flags.OldestUnsubmitted
	if flags.Unsubmitted != 2 || flags.Accepted != 1 || oldest == nil ||
		nameOf(oldest.Actor) != "captain / laptop" || !oldest.At.Equal(start.Add(time.Minute)) {
		t.Errorf("the board counts %+v with the oldest %+v", flags, oldest)
	}
	for _, other := range board.Challenges[1:] {
		if other.Flags != (model.FlagCounts{}) {
			t.Errorf("%s without unsubmitted flags has %+v", other.Name, other.Flags)
		}
	}
}
