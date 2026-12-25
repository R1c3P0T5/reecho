package service

import (
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestBoardNamesLastWorker(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	first := createChallenge(t, s, captain, teamID)
	second := createChallenge(t, s, captain, teamID)
	untouched := createChallenge(t, s, captain, teamID)
	lastWorkers := func() map[string]*model.LastWorker {
		t.Helper()
		board, err := s.Board(t.Context(), captain, first.CompetitionID)
		if err != nil {
			t.Fatal(err)
		}
		workers := map[string]*model.LastWorker{}
		for _, c := range board.Challenges {
			workers[c.ID] = c.LastWorker
		}
		return workers
	}
	claimWork(t, s, member, first.ID, "")
	setClock(2 * time.Hour)
	newer := claimWork(t, s, captain, first.ID, "")
	setClock(4 * time.Hour)
	claimWork(t, s, member, second.ID, "")

	got := lastWorkers()
	if w := got[first.ID]; w == nil || w.Actor.User.ID != captain.user.ID || !w.EndedAt.Equal(newer.ExpiresAt) {
		t.Errorf("the last worker is %+v, want the captain until %v", w, newer.ExpiresAt)
	}
	if got[second.ID] != nil || got[untouched.ID] != nil {
		t.Errorf("a claimed and an untouched challenge have the last workers %+v and %+v", got[second.ID], got[untouched.ID])
	}
}
