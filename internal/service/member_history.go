package service

import (
	"context"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// MemberHistory returns what a member of the team solved, worked on and writes up in its competitions.
func (s *Service) MemberHistory(
	ctx context.Context, actor Actor, teamID, userID string,
) (history model.MemberHistory, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, viewMemberHistory, teamID); err != nil {
			return err
		}
		if _, err := tx.MemberRole(teamID, userID); err != nil {
			return err
		}
		history, err = memberHistory(tx, teamID, userID)
		return err
	})
	return history, err
}

func memberHistory(tx *store.Tx, teamID, userID string) (model.MemberHistory, error) {
	history := model.MemberHistory{Competitions: []model.MemberCompetition{}}
	competitions, err := tx.Competitions(teamID)
	if err != nil {
		return history, err
	}
	solved, writeups, err := memberChallenges(tx, teamID, userID)
	if err != nil {
		return history, err
	}
	worked, err := memberWork(tx, teamID, userID, solved)
	if err != nil {
		return history, err
	}
	for _, competition := range competitions {
		id := competition.ID
		if worked[id] == nil && solved[id] == nil && writeups[id] == nil {
			continue
		}
		history.Competitions = append(history.Competitions, model.MemberCompetition{
			ID: id, Name: competition.Name,
			Solved:   append([]model.MemberSolve{}, solved[id]...),
			Writeups: append([]model.MemberWriteup{}, writeups[id]...),
			WorkedOn: append([]model.MemberWork{}, worked[id]...),
		})
	}
	return history, nil
}

// memberWork returns, by competition, the claimed challenges that are not among those the member solved.
// A competition with solved claims only has an empty entry.
func memberWork(
	tx *store.Tx, teamID, userID string, solved map[string][]model.MemberSolve,
) (map[string][]model.MemberWork, error) {
	claimed, competitions, err := tx.ClaimedChallenges(teamID, userID)
	if err != nil {
		return nil, err
	}
	isSolved := map[string]bool{}
	for _, solves := range solved {
		for _, solve := range solves {
			isSolved[solve.ID] = true
		}
	}
	worked := map[string][]model.MemberWork{}
	for _, h := range claimed {
		id := competitions[h.ID]
		if worked[id] == nil {
			worked[id] = []model.MemberWork{}
		}
		if !isSolved[h.ID] {
			worked[id] = append(worked[id], h)
		}
	}
	return worked, nil
}

// memberChallenges returns, by competition, the challenges that the member solved and the writeups of the member.
func memberChallenges(
	tx *store.Tx, teamID, userID string,
) (map[string][]model.MemberSolve, map[string][]model.MemberWriteup, error) {
	challenges, competitions, err := tx.SolvedChallenges(teamID)
	if err != nil {
		return nil, nil, err
	}
	// No other solver or writer matters here.
	if err := addSolvers(tx, []string{userID}, challenges); err != nil {
		return nil, nil, err
	}
	solved := map[string][]model.MemberSolve{}
	var written []model.BoardChallenge
	for _, h := range challenges {
		if h.Solver != nil && h.Solver.ID == userID {
			id := competitions[h.ID]
			solved[id] = append(solved[id],
				model.MemberSolve{ID: h.ID, Name: h.Name, Category: h.Category, Points: h.Points})
		}
		if h.WriteupAuthor != nil && h.WriteupAuthor.ID == userID {
			written = append(written, h)
		}
	}
	ids := make([]string, len(written))
	for i, h := range written {
		ids[i] = h.ID
	}
	states, err := tx.WriteupStatesOfChallenges(ids)
	if err != nil {
		return nil, nil, err
	}
	writeups := map[string][]model.MemberWriteup{}
	for _, h := range written {
		id := competitions[h.ID]
		writeups[id] = append(writeups[id],
			model.MemberWriteup{ChallengeID: h.ID, Name: h.Name, State: writeupProgress(states[h.ID])})
	}
	return solved, writeups, nil
}

// writeupProgress takes nil for a writeup that nobody has written.
func writeupProgress(state *model.WriteupState) model.WriteupProgress {
	switch {
	case state == nil:
		return model.WriteupNotWritten
	case state.Completed == nil:
		return model.WriteupInProgress
	}
	return model.WriteupComplete
}
