package service

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// readSolves asks CTFd only when a requested sync checks them again or a solved challenge has none stored.
// A sync goes on without them when CTFd fails to list them, and returns that failure to pause after it.
func (s *Service) readSolves(
	ctx context.Context, source model.CTFdSource, from ctfd.Source, snapshot ctfd.Snapshot, policy downloadPolicy,
) (solves []ctfd.Solve, failure *ctfd.Error, err error) {
	solved := []int64{}
	for _, challenge := range snapshot.Challenges {
		if challenge.Solved {
			solved = append(solved, challenge.ID)
		}
	}
	if len(solved) == 0 {
		return nil, nil, nil
	}
	if !policy.requested {
		var stored map[int64]model.CTFdSolve
		err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
			stored, err = tx.CTFdSolvesByCTFdID(source.CompetitionID)
			return err
		})
		isStored := func(id int64) bool { _, ok := stored[id]; return ok }
		if err != nil || !slices.ContainsFunc(solved, func(id int64) bool { return !isStored(id) }) {
			return nil, nil, err
		}
	}
	limited, cancel := context.WithTimeout(ctx, ctfdSyncTimeout)
	defer cancel()
	solves, err = s.ctfd.Solves(limited, from)
	switch {
	case err == nil:
		return solvesOfSolved(solves, snapshot), nil, nil
	case ctx.Err() != nil:
		return nil, nil, ctx.Err()
	}
	failure, isFailure := errors.AsType[*ctfd.Error](err)
	if !isFailure && !errors.Is(err, context.DeadlineExceeded) {
		return nil, nil, err
	}
	log.Warn("ctfd", "read solves of competition %s failed, %v", source.CompetitionID, err)
	return nil, failure, nil
}

// solvesOfSolved keeps one solve for each challenge that can be solved here after the sync. CTFd can list any number
// of them, and each takes statements in the write transaction. A locked challenge keeps the state that it had.
func solvesOfSolved(listed []ctfd.Solve, snapshot ctfd.Snapshot) []ctfd.Solve {
	wanted := map[int64]bool{}
	for _, challenge := range snapshot.Challenges {
		if challenge.Solved || challenge.Locked {
			wanted[challenge.ID] = true
		}
	}
	solves := []ctfd.Solve{}
	for _, solve := range listed {
		if wanted[solve.ChallengeID] {
			delete(wanted, solve.ChallengeID)
			solves = append(solves, solve)
		}
	}
	return solves
}

// saveSolves stores what CTFd listed and drops what it no longer reports as solved. A solve that it leaves out
// stays, such as one of a user who has left the team on CTFd since.
func saveSolves(tx *store.Tx, competition model.Competition, solves []ctfd.Solve) error {
	changed, err := followRenames(tx, competition.ID, solves)
	if err != nil {
		return err
	}
	for _, solve := range solves {
		isNew, err := tx.SaveCTFdSolve(competition.ID, solve.ChallengeID, model.CTFdSolve{
			AccountID: solve.AccountID, Account: accountName(solve), At: solve.At,
		})
		if err != nil {
			return err
		}
		if isNew {
			changed++
		}
	}
	deleted, err := tx.DeleteUnreportedCTFdSolves(competition.ID)
	if err != nil {
		return err
	}
	if err := tx.StoreCTFdAccountMatches(competition.ID); err != nil || changed+deleted == 0 {
		return err
	}
	return recordSyncedCount(tx, competition, model.EventSolversChanged, changed+deleted)
}

// followRenames gives an account that CTFd has renamed its new name, also where CTFd no longer lists the solve.
// A solve that is listed again with its time shows that the ID still belongs to the same account, which after a reset
// of CTFd it need not.
func followRenames(tx *store.Tx, competitionID string, solves []ctfd.Solve) (renamed int, err error) {
	stored, err := tx.CTFdSolvesByCTFdID(competitionID)
	if err != nil {
		return 0, err
	}
	for _, solve := range solves {
		old, ok := stored[solve.ChallengeID]
		name := accountName(solve)
		if !ok || old.AccountID != solve.AccountID || old.Account == name ||
			old.At == nil || solve.At == nil || old.At.Unix() != solve.At.Unix() {
			continue
		}
		count, err := tx.RenameCTFdAccount(competitionID, solve.AccountID, &old.Account, name)
		if err != nil {
			return 0, err
		}
		renamed += count
	}
	return renamed, nil
}

func accountName(solve ctfd.Solve) string {
	name := cleanLine(solve.Account, maxCTFdAccountCharacters)
	if !strings.ContainsFunc(name, isVisible) {
		return fmt.Sprintf("#%d", solve.AccountID)
	}
	return name
}
