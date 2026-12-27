package service

import (
	"errors"
	"fmt"
	"testing"
)

// listedHistory returns a line for each competition: its ID, what the member solved, the writeups and the other work of the member.
func listedHistory(t *testing.T, s *Service, actor, member Actor, teamID string) []string {
	t.Helper()
	history, err := s.MemberHistory(t.Context(), actor, teamID, member.user.ID)
	if err != nil {
		t.Fatal(err)
	}
	lines := []string{}
	for _, c := range history.Competitions {
		line := c.ID
		for _, solve := range c.Solved {
			line += " solved:" + solve.ID
		}
		for _, writeup := range c.Writeups {
			line += " " + string(writeup.State) + ":" + writeup.ChallengeID
		}
		for _, work := range c.WorkedOn {
			line += " worked:" + work.ID
		}
		lines = append(lines, line)
	}
	return lines
}

func TestMemberHistoryHoldsWhatTheMemberDidInTheTeam(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	solver := addMember(t, s, captain, teamID, "solver")
	challenge := createChallenge(t, s, captain, teamID)
	// The same people work in another team too.
	otherTeamID := addTeamWithHandle(t, s, captain, "other")
	if _, err := s.JoinTeam(t.Context(), solver, addInvite(t, s, captain, otherTeamID)); err != nil {
		t.Fatal(err)
	}
	other := createChallenge(t, s, captain, otherTeamID)
	claimWork(t, s, solver, other.ID, "Leak")
	unsolved := addChallenge(t, s, captain, challenge.CompetitionID, "Unsolved")
	claimWork(t, s, solver, unsolved.ID, "Leak")

	claimWork(t, s, captain, challenge.ID, "Leak libc")
	claimWork(t, s, solver, challenge.ID, "Leak libc")
	acceptFlag(t, s, captain, saveFlag(t, s, solver, challenge.ID, "EOF{first}"))

	check := func(member Actor, want ...string) {
		t.Helper()
		got := listedHistory(t, s, captain, member, teamID)
		if fmt.Sprint(got) != fmt.Sprint(want) {
			t.Errorf("the history of %s is %q, want %q", member.user.Name, got, want)
		}
	}
	id := challenge.CompetitionID
	// The captain worked on what another solved.
	check(solver, id+" solved:"+challenge.ID+" not_written:"+challenge.ID+" worked:"+unsolved.ID)
	check(captain, id+" worked:"+challenge.ID)

	saveWriteup(t, s, captain, challenge.ID, 0, "Solved")
	if _, err := s.NameWriteupAuthor(t.Context(), captain, challenge.ID, captain.user.ID); err != nil {
		t.Fatal(err)
	}
	check(solver, id+" solved:"+challenge.ID+" worked:"+unsolved.ID)
	check(captain, id+" in_progress:"+challenge.ID+" worked:"+challenge.ID)

	outsider := addUser(t, s, "outsider")
	if _, err := s.MemberHistory(t.Context(), captain, teamID, outsider.user.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("the history of a user outside the team got %v", err)
	}
	if err := s.DeleteCompetition(t.Context(), captain, id); err != nil {
		t.Fatal(err)
	}
	check(solver)
	check(captain)
}
