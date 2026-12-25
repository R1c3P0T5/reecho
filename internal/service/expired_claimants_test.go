package service

import (
	"slices"
	"testing"
	"time"
)

func TestBoardNamesExpiredClaimants(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	expired := func() []string {
		t.Helper()
		board, err := s.Board(t.Context(), captain, challenge.CompetitionID)
		if err != nil {
			t.Fatal(err)
		}
		return board.Challenges[0].ExpiredClaimants
	}

	claimWork(t, s, member, challenge.ID, "")
	setClock(2 * time.Hour)
	// The claim of another member ends later and is no work of the first one.
	running := claimWork(t, s, captain, challenge.ID, "")
	if got := expired(); !slices.Equal(got, []string{member.user.ID}) {
		t.Errorf("after the claim expired, got %v", got)
	}

	ended := claimWork(t, s, member, challenge.ID, "")
	if got := expired(); len(got) != 0 {
		t.Errorf("while the member works again, got %v", got)
	}
	for actor, claim := range map[*Actor]string{&member: ended.ID, &captain: running.ID} {
		if _, err := s.ReleaseClaim(t.Context(), *actor, claim, ""); err != nil {
			t.Fatal(err)
		}
	}
	if got := expired(); len(got) != 0 {
		t.Errorf("after the member ended the work, got %v", got)
	}
}
