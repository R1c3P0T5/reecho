package service

import (
	"cmp"
	"slices"
	"strings"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// solverOf decides who solved the challenge: the member of the CTFd account that submitted the flag, else who saved the
// first accepted flag, else who worked on it last. It needs the flags and all claims of the challenge, oldest first,
// and takes what CTFd says by challenge. members are those who count as members of the team.
//
// shown has no ID for a CTFd account without a member and for a user who is not among the members, and is zero for
// nobody. author is the member who writes the writeup by default, whom an account without a member does not decide.
func solverOf(
	challenge model.Challenge, ctfdSolves map[string]model.CTFdSolve, members []string,
) (shown model.Solver, author *model.UserIdentity) {
	if challenge.State != model.StateSolved {
		return model.Solver{}, nil
	}
	if recorded, ok := recordedSolver(challenge); ok {
		shown = model.Solver{Name: recorded.Name}
		if slices.Contains(members, recorded.ID) {
			shown, author = model.Solver(recorded), &recorded
		}
	}
	if solve, ok := ctfdSolves[challenge.ID]; ok {
		shown = model.Solver{Name: solve.Account}
		if solve.Member != nil {
			shown, author = model.Solver(*solve.Member), solve.Member
		}
	}
	return shown, author
}

// recordedSolver is who the records of the team name: who saved the first accepted flag, else who worked on it last.
func recordedSolver(challenge model.Challenge) (solver model.UserIdentity, ok bool) {
	// A client acts as a user of its own, so this is also the owner of one.
	for _, flag := range challenge.Flags {
		if flag.Status == model.FlagAccepted {
			return flag.Actor.User, true
		}
	}
	var last time.Time
	for _, claim := range challenge.Claims {
		// An active claim expires later than every ended one.
		end := claim.ExpiresAt
		if claim.EndedAt != nil {
			end = *claim.EndedAt
		}
		if !end.Before(last) {
			solver, ok, last = claim.Actor.User, true, end
		}
	}
	return solver, ok
}

// ctfdAccounts returns the accounts of the solves, by name. An account is as its latest solve has it.
func ctfdAccounts(solves map[string]model.CTFdSolve) []model.PlatformAccount {
	latest, counts := map[string]model.CTFdSolve{}, map[string]int{}
	for _, solve := range solves {
		if other, ok := latest[solve.AccountID]; !ok || compareSolves(solve, other) > 0 {
			latest[solve.AccountID] = solve
		}
		counts[solve.AccountID]++
	}
	accounts := []model.PlatformAccount{}
	for id, solve := range latest {
		accounts = append(accounts, model.PlatformAccount{
			ID: id, Name: solve.Account, Member: solve.Member, IsChosen: solve.IsChosen, Solves: counts[id],
		})
	}
	slices.SortFunc(accounts, func(a, b model.PlatformAccount) int {
		return cmp.Or(strings.Compare(foldName(a.Name), foldName(b.Name)), model.CompareExternalIDs(a.ID, b.ID))
	})
	return accounts
}

// compareSolves orders by time, those without one first, and by name where the times are equal.
func compareSolves(a, b model.CTFdSolve) int {
	var atA, atB time.Time
	if a.At != nil {
		atA = *a.At
	}
	if b.At != nil {
		atB = *b.At
	}
	return cmp.Or(atA.Compare(atB), strings.Compare(a.Account, b.Account))
}

// solvedAt is when CTFd says the challenge was solved, else when a member moved it to solved.
func solvedAt(
	challenge model.ChallengeSummary, ctfdSolves map[string]model.CTFdSolve, movedBySync map[string]bool,
) *time.Time {
	if challenge.State != model.StateSolved {
		return nil
	}
	if at := ctfdSolves[challenge.ID].At; at != nil {
		return at
	}
	if movedBySync[challenge.ID] {
		return nil
	}
	return &challenge.StateSince
}
