package service

import (
	"encoding/json"
	"io"
	"net/http"
	"slices"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// solver returns the solver and the time of the solve that the board gives the challenge.
func (s syncedTeam) solver(t *testing.T, name string) (solver model.Solver, at time.Time) {
	t.Helper()
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, challenge := range board.Challenges {
		if challenge.Name != name || challenge.Solver == nil {
			continue
		}
		if challenge.SolvedAt != nil {
			at = *challenge.SolvedAt
		}
		return *challenge.Solver, at
	}
	return model.Solver{}, time.Time{}
}

func (s syncedTeam) accept(t *testing.T, actor Actor, challengeID, text string) {
	t.Helper()
	flag := saveFlag(t, s.Service, actor, challengeID, text)
	if _, err := s.JudgeFlag(t.Context(), actor, flag.ID, model.FlagUnsubmitted, model.FlagAccepted, ""); err != nil {
		t.Fatal(err)
	}
}

func TestSolverIsAccountOfCTFd(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	at := time.Date(2026, 5, 1, 12, 0, 0, 0, time.UTC)
	s.ctfd.SetSolves(ctfdtest.Solve{ChallengeID: 2, UserID: 31, User: "Second", At: at})
	first := addMember(t, s.Service, s.captain, s.teamID, "first")
	second := addMember(t, s.Service, s.captain, s.teamID, "second")
	s.sync(t)
	warmUp := s.challenge(t, "Warm-up")
	// A second save of a text keeps the flag of the first, so only CTFd tells that the other one submitted it.
	s.accept(t, first, warmUp.ID, "EOF{rules}")
	saveFlag(t, s.Service, second, warmUp.ID, "EOF{rules}")

	if solver, solvedAt := s.solver(t, "Warm-up"); solver.ID != second.user.ID || !solvedAt.Equal(at) {
		t.Errorf("the solver is %+v at %s", solver, solvedAt)
	}
}

func TestChosenMemberOfCTFdAccount(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	solve := ctfdtest.Solve{ChallengeID: 2, UserID: 31, User: "Night Owl", At: time.Unix(1_800_000_000, 0)}
	s.ctfd.SetSolves(solve)
	member := addMember(t, s.Service, s.captain, s.teamID, "member")
	s.sync(t)
	s.accept(t, s.captain, s.challenge(t, "Warm-up").ID, "EOF{rules}")

	// An account without a member is named as CTFd does, and the flags still decide the writeup author.
	if solver, _ := s.solver(t, "Warm-up"); solver != (model.Solver{Name: "Night Owl"}) {
		t.Errorf("with an unknown account the solver is %+v", solver)
	}
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, challenge := range board.Challenges {
		if author := challenge.WriteupAuthor; challenge.Name == "Warm-up" && (author == nil || author.ID != s.captain.user.ID) {
			t.Errorf("the default writeup author is %+v", author)
		}
	}

	since := s.lastSeq(t)
	if err := s.ChooseCTFdAccountMember(t.Context(), s.captain, s.competition.ID, "31", member.user.ID); err != nil {
		t.Fatal(err)
	}
	if solver, _ := s.solver(t, "Warm-up"); solver.ID != member.user.ID {
		t.Errorf("after the choice the solver is %+v", solver)
	}
	// The list of due writeups has the same author as the board, though the captain saved the flag.
	if theirs, mine := dueNames(t, s.Service, member), dueNames(t, s.Service, s.captain); !slices.Equal(theirs, []string{"Warm-up"}) || len(mine) != 0 {
		t.Errorf("the member is to write %v and the captain %v", theirs, mine)
	}
	if types := s.eventTypes(t, since); len(types) != 1 || types[0] != "platform_account_changed by captain" {
		t.Errorf("the choice added the events %v", types)
	}

	// After a reset CTFd can give the ID to another user, whom the choice was not made for.
	solve.User, solve.At = "Early Bird", solve.At.Add(time.Hour)
	s.ctfd.SetSolves(solve)
	s.sync(t)
	if solver, _ := s.solver(t, "Warm-up"); solver != (model.Solver{Name: "Early Bird"}) {
		t.Errorf("with another account under the ID the solver is %+v", solver)
	}
}

func TestSyncWithoutSolves(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != "/api/v1/teams/me/solves" {
			return false
		}
		w.WriteHeader(http.StatusForbidden)
		return true
	})
	if synced := s.sync(t); !resultIs(synced, model.PlatformSyncResult{Added: 4}) || synced.LastFailure != nil {
		t.Fatalf("the sync gave %+v and %+v", synced.Result, synced.LastFailure)
	}
	s.accept(t, s.captain, s.challenge(t, "Warm-up").ID, "EOF{rules}")
	// The sync moved the challenge to solved, so the time of its state is not that of the solve.
	if solver, solvedAt := s.solver(t, "Warm-up"); solver.ID != s.captain.user.ID || !solvedAt.IsZero() {
		t.Errorf("the solver is %+v at %s", solver, solvedAt)
	}
}

func TestNoSolveOfAnotherCTFdStays(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.ctfd.SetSolves(ctfdtest.Solve{ChallengeID: 2, UserID: 31, User: "Night Owl", At: time.Unix(1_800_000_000, 0)})
	s.sync(t)
	if err := s.ChooseCTFdAccountMember(t.Context(), s.captain, s.competition.ID, "31", s.captain.user.ID); err != nil {
		t.Fatal(err)
	}
	other := newCTFd(t, baseChallenges()...)
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(other)); err != nil {
		t.Fatal(err)
	}
	if solver, _ := s.solver(t, "Warm-up"); solver != (model.Solver{}) {
		t.Errorf("after the address changed the solver is %+v", solver)
	}

	// The account with the ID on the new CTFd is another user.
	other.SetSolves(ctfdtest.Solve{ChallengeID: 2, UserID: 31, User: "Night Owl", At: time.Unix(1_800_000_100, 0)})
	s.sync(t)
	if solver, _ := s.solver(t, "Warm-up"); solver != (model.Solver{Name: "Night Owl"}) {
		t.Errorf("on the other CTFd the solver is %+v", solver)
	}
}

func TestRenamesKeepMemberOfCTFdAccount(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	solve := ctfdtest.Solve{ChallengeID: 2, UserID: 31, User: "Night", At: time.Unix(1_800_000_000, 0)}
	s.ctfd.SetSolves(solve)
	member := addMember(t, s.Service, s.captain, s.teamID, "night")
	s.sync(t)

	// ChangeName asks for a password, which these users do not have.
	rename := func(tx *store.Tx) error { return tx.SetUserName(member.user.ID, "morning") }
	if err := s.store.Write(t.Context(), rename); err != nil {
		t.Fatal(err)
	}
	// Who takes the name next did not solve anything.
	addMember(t, s.Service, s.captain, s.teamID, "night")
	s.sync(t)
	if solver, _ := s.solver(t, "Warm-up"); solver.ID != member.user.ID {
		t.Errorf("after the rename of the member the solver is %+v", solver)
	}

	solve.User = "Dusk"
	s.ctfd.SetSolves(solve)
	s.sync(t)
	if solver, _ := s.solver(t, "Warm-up"); solver.ID != member.user.ID {
		t.Errorf("after the rename of the account the solver is %+v", solver)
	}
}

// CTFd leaves out some solves, which would keep the earlier name of an account for ever.
func TestRenamedCTFdAccountIsOne(t *testing.T) {
	t.Parallel()
	challenges := baseChallenges()
	challenges[2].Solved = true
	s := newSyncedTeam(t, challenges...)
	early := ctfdtest.Solve{ChallengeID: 2, UserID: 31, User: "Night", At: time.Unix(1_800_000_000, 0)}
	late := ctfdtest.Solve{ChallengeID: 3, UserID: 31, User: "Night", At: time.Unix(1_800_000_100, 0)}
	s.ctfd.SetSolves(early, late)
	s.sync(t)

	late.User = "Dusk"
	s.ctfd.SetSolves(late)
	s.sync(t)
	if solver, _ := s.solver(t, "Warm-up"); solver.Name != "Dusk" {
		t.Errorf("the solver of the solve that CTFd leaves out is %+v", solver)
	}
}

func TestLinkKeepsSolveOfCTFd(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.ctfd.SetSolves(ctfdtest.Solve{ChallengeID: 2, UserID: 31, User: "Night", At: time.Unix(1_800_000_000, 0)})
	ours, _ := s.add(t, "warm-up"), s.add(t, "WARM-UP")
	s.sync(t)
	if _, err := s.LinkChallengeToCTFd(t.Context(), s.captain, ours.ID, "2"); err != nil {
		t.Fatal(err)
	}
	if solver, _ := s.solver(t, "Warm-up"); solver.Name != "Night" {
		t.Errorf("after the link the solver is %+v", solver)
	}
}

func TestSolveOutsideJSONYears(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != "/api/v1/teams/me/solves" {
			return false
		}
		// The offset puts the date in a year before 0 in UTC.
		_, _ = io.WriteString(w, `{"success": true, "data": [
			{"challenge_id": 2, "user": {"id": 31, "name": "Night"}, "date": "0000-01-01T00:00:00+23:00"}]}`)
		return true
	})
	s.sync(t)
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := json.Marshal(board); err != nil {
		t.Error(err)
	}
}
