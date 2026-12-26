package service

import (
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestListedCompetitionCountsAsBoard(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	first := createChallenge(t, s, captain, teamID)
	add := func(name string, points *int64) string {
		t.Helper()
		draft := model.Challenge{CompetitionID: first.CompetitionID}
		draft.Name, draft.Points = name, points
		challenge, err := s.CreateChallenge(t.Context(), captain, draft)
		if err != nil {
			t.Fatal(err)
		}
		return challenge.ID
	}
	claim := func(challengeID string, minutes int64) {
		t.Helper()
		if _, _, err := s.ClaimWork(t.Context(), captain, challengeID, nil, nil, &minutes); err != nil {
			t.Fatal(err)
		}
	}
	expired, doing := add("expired", new(int64(100))), add("doing", new(int64(50)))
	completed, drafted := add("completed", new(int64(200))), add("drafted", new(int64(10)))
	closed, review, stuck := add("closed", new(int64(1000))), add("review", nil), first.ID

	for _, id := range []string{drafted, closed, review, stuck} {
		saveFlag(t, s, captain, id, "flag")
	}
	saveWriteup(t, s, captain, completed, 0, "Solved")
	saveWriteup(t, s, captain, completed, 1, "Solved by a leak")
	completeWriteupOf(t, s, captain, completed, 2)
	saveWriteup(t, s, captain, drafted, 0, "Draft")
	setState(t, s, completed, model.StateSolved)
	setState(t, s, drafted, model.StateSolved)
	setState(t, s, closed, model.StateClosed)
	setState(t, s, stuck, model.StateStuck)
	claim(doing, 240)
	claim(expired, 5)
	// No write follows, so the expired claim has not ended in the database.
	setClock(time.Hour)

	competitions, err := s.Competitions(t.Context(), captain, teamID)
	if err != nil {
		t.Fatal(err)
	}
	want := model.CompetitionProgress{
		States: model.StateCounts{Open: 1, Doing: 1, Stuck: 1, Review: 1, Solved: 2, Closed: 1},
		Points: model.PointTotals{Solved: 210, Total: 360},
		// The review and the stuck one: the flags of the finished ones need no check.
		ToReview:           2,
		WriteupsIncomplete: 1,
	}
	if got := competitions[0].CompetitionProgress; got != want {
		t.Errorf("got %+v, want %+v", got, want)
	}
}
