package service

import (
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func addChallenge(t *testing.T, s *Service, actor Actor, competitionID, name string) model.Challenge {
	t.Helper()
	draft := model.Challenge{CompetitionID: competitionID}
	draft.Name = name
	challenge, err := s.CreateChallenge(t.Context(), actor, draft)
	if err != nil {
		t.Fatal(err)
	}
	return challenge
}

func moveChallenge(t *testing.T, s *Service, actor Actor, challengeID string, from, to model.ChallengeState) {
	t.Helper()
	if _, err := s.MoveChallenge(t.Context(), actor, challengeID, from, to, "Need a leak"); err != nil {
		t.Fatal(err)
	}
}

func TestHistoryKeepsToChallengesOfCompetition(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	moved, elsewhere := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	competitionID := moved.CompetitionID
	addChallenge(t, s, captain, competitionID, "Quiet")
	deleted := addChallenge(t, s, captain, competitionID, "Deleted")
	since := lastSeq(t, s, captain, teamID)

	moveChallenge(t, s, captain, moved.ID, "open", "stuck")
	moveChallenge(t, s, captain, moved.ID, "stuck", "doing")
	for _, other := range []model.Challenge{elsewhere, deleted} {
		moveChallenge(t, s, captain, other.ID, "open", "review")
	}
	if err := s.DeleteChallenge(t.Context(), captain, deleted.ID); err != nil {
		t.Fatal(err)
	}
	added := addChallenge(t, s, captain, competitionID, "Added")

	changes, err := s.Changes(t.Context(), captain, competitionID, since)
	if err != nil {
		t.Fatal(err)
	}
	if len(changes.Challenges) != 2 || changes.Challenges[0].ID != added.ID || changes.Challenges[1].ID != moved.ID {
		t.Fatalf("the changed challenges are %+v, want %s and %s", changes.Challenges, added.ID, moved.ID)
	}
	if from := changes.Challenges[0].FromState; from != nil {
		t.Errorf("the added challenge was %s before", *from)
	}
	was := changes.Challenges[1]
	if was.FromState == nil || *was.FromState != "open" || was.Counts[model.EventChallengeMoved] != 2 {
		t.Errorf("the moved challenge has %+v, want 2 moves from open", was)
	}
}

func TestChangesLeaveOutUndoneVerdict(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
	confirmed := model.Verdict{Finding: 1, Status: model.FindingConfirmed, Note: "Seen"}
	var seqs []int64
	for version := range int64(2) {
		seqs = append(seqs, lastSeq(t, s, captain, teamID))
		if _, err := s.JudgeFinding(t.Context(), captain, challenge.ID, 2*version+1, confirmed); err != nil {
			t.Fatal(err)
		}
		if _, err := s.UndoVerdict(t.Context(), captain, challenge.ID, 1, 2*version+2); err != nil {
			t.Fatal(err)
		}
	}
	// The second one starts between a verdict and its undoing.
	for undone, since := range map[int]int64{2: seqs[0], 1: seqs[1] + 1} {
		changes, err := s.Changes(t.Context(), captain, challenge.CompetitionID, since)
		if err != nil {
			t.Fatal(err)
		}
		counts := changes.Challenges[0].Counts
		if _, judged := counts[model.EventFindingJudged]; judged || counts[model.EventVerdictUndone] != undone {
			t.Errorf("the changes after seq %d count %v", since, counts)
		}
	}
}

func TestChangesTellTimeOfOwnTeam(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain, other := addUser(t, s, "captain"), addUser(t, s, "other")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	last := s.store.Now()
	setClock(time.Hour)
	// The other team has events with the same seqs and more, all of them later.
	othersID := addTeamWithHandle(t, s, other, "others")
	createChallenge(t, s, other, othersID)
	createChallenge(t, s, other, othersID)

	changes, err := s.Changes(t.Context(), captain, challenge.CompetitionID, lastSeq(t, s, other, othersID))
	if err != nil {
		t.Fatal(err)
	}
	if at := changes.Since.At; at == nil || !at.Equal(last) {
		t.Errorf("the changes are since %v, want the last event of the team at %v", at, last)
	}
}
