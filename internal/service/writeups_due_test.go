package service

import (
	"slices"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func dueNames(t *testing.T, s *Service, actor Actor) []string {
	t.Helper()
	due, err := s.WriteupsDue(t.Context(), actor)
	if err != nil {
		t.Fatal(err)
	}
	names := []string{}
	for _, each := range due {
		names = append(names, each.Challenge.Name)
	}
	slices.Sort(names)
	return names
}

func completeWriteupOf(t *testing.T, s *Service, actor Actor, challengeID string, version int64) {
	t.Helper()
	if _, err := s.CompleteWriteup(t.Context(), actor, challengeID, version); err != nil {
		t.Fatal(err)
	}
}

func TestWriteupsDueFollowTheBoardAuthor(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	competitionID := createChallenge(t, s, captain, teamID).CompetitionID
	solve := func(name string, solver Actor) model.Challenge {
		t.Helper()
		draft := model.Challenge{CompetitionID: competitionID}
		draft.Name = name
		challenge, err := s.CreateChallenge(t.Context(), captain, draft)
		if err != nil {
			t.Fatal(err)
		}
		claimWork(t, s, solver, challenge.ID, "")
		setState(t, s, challenge.ID, model.StateSolved)
		return challenge
	}
	nameAuthor := func(challenge model.Challenge, author Actor) {
		t.Helper()
		if _, err := s.NameWriteupAuthor(t.Context(), captain, challenge.ID, author.user.ID); err != nil {
			t.Fatal(err)
		}
	}
	solve("solved", member)
	solve("of another", captain)
	nameAuthor(solve("handed over", member), captain)
	nameAuthor(solve("taken on", captain), member)
	completed := solve("completed", member)
	saveWriteup(t, s, member, completed.ID, 0, "Solved")
	completeWriteupOf(t, s, member, completed.ID, 1)
	drafted := solve("drafted", member)
	saveWriteup(t, s, member, drafted.ID, 0, "Draft")
	// A flag decides before the last worker.
	flagged := solve("flag of another", member)
	acceptFlag(t, s, captain, saveFlag(t, s, captain, flagged.ID, "EOF{a}"))

	if names, want := dueNames(t, s, member), []string{"drafted", "solved", "taken on"}; !slices.Equal(names, want) {
		t.Errorf("the member is to write %v, want %v", names, want)
	}
}

func TestWriteupsDueLeaveOutClosedScopes(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	stopClock(s)
	captain := addUser(t, s, "captain")
	now := s.store.Now()
	day := 24 * time.Hour
	solveIn := func(teamHandle, name string, starts, ends time.Duration) (teamID, competitionID string, member Actor) {
		t.Helper()
		teamID = addTeamWithHandle(t, s, captain, teamHandle)
		member = addMember(t, s, captain, teamID, teamHandle+"-member")
		draft := model.Competition{}
		draft.TeamID, draft.Handle, draft.Name = teamID, "ctf", name
		if starts != 0 {
			draft.StartsAt = new(now.Add(starts))
		}
		if ends != 0 {
			draft.EndsAt = new(now.Add(ends))
		}
		competition, err := s.CreateCompetition(t.Context(), captain, draft)
		if err != nil {
			t.Fatal(err)
		}
		challenge := model.Challenge{CompetitionID: competition.ID}
		challenge.Name = name
		if challenge, err = s.CreateChallenge(t.Context(), captain, challenge); err != nil {
			t.Fatal(err)
		}
		claimWork(t, s, member, challenge.ID, "")
		setState(t, s, challenge.ID, model.StateSolved)
		return teamID, competition.ID, member
	}
	expect := func(member Actor, want ...string) {
		t.Helper()
		if names := dueNames(t, s, member); !slices.Equal(names, append([]string{}, want...)) {
			t.Errorf("%s is to write %v, want %v", member.user.Name, names, want)
		}
	}
	_, _, running := solveIn("running", "running", -day, day)
	_, _, recent := solveIn("recent", "recent", -40*day, -30*day)
	_, _, old := solveIn("old", "old", -40*day, -30*day-time.Second)
	_, _, upcoming := solveIn("upcoming", "upcoming", day, 2*day)
	removedFrom, _, removed := solveIn("removed", "removed", 0, 0)
	_, deleted, ofDeleted := solveIn("deleted", "deleted", 0, 0)
	gone, _, ofGone := solveIn("gone", "gone", 0, 0)
	expect(running, "running")
	expect(recent, "recent")
	expect(old)
	expect(upcoming)
	expect(removed, "removed")

	if err := s.RemoveMember(t.Context(), captain, removedFrom, removed.user.ID); err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteCompetition(t.Context(), captain, deleted); err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteTeam(t.Context(), captain, gone); err != nil {
		t.Fatal(err)
	}

	expect(removed)
	expect(ofDeleted)
	expect(ofGone)
}
