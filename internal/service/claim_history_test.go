package service

import (
	"slices"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/store"
)

func TestClaimHistoryEndsExpiredClaims(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member, idle := addMember(t, s, captain, teamID, "member"), addMember(t, s, captain, teamID, "idle")
	challenge, elsewhere := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	expired := claimWork(t, s, member, challenge.ID, "Leak libc")
	claimWork(t, s, idle, elsewhere.ID, "Read the binary")
	expired.ExpiresAt = time.Now().Add(-time.Minute)
	err := s.store.Write(t.Context(), func(tx *store.Tx) error { return tx.UpdateClaim(expired) })
	if err != nil {
		t.Fatal(err)
	}

	history, err := s.ClaimHistory(t.Context(), captain, challenge.CompetitionID, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	if len(history.Claims) != 1 || history.Claims[0].ID != expired.ID || history.Claims[0].EndedAt == nil {
		t.Errorf("the claims are %+v, want only %s, ended", history.Claims, expired.ID)
	}
	var wrote []string
	for _, actor := range history.Actors {
		if actor.LastEventAt != nil {
			wrote = append(wrote, actor.Actor.User.Name)
		}
	}
	if want := []string{"captain", "member"}; len(history.Actors) != 3 || !slices.Equal(wrote, want) {
		t.Errorf("of the actors %+v, %v wrote in the competition, want %v of 3", history.Actors, wrote, want)
	}

	history, err = s.ClaimHistory(t.Context(), captain, challenge.CompetitionID, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	if len(history.Claims) != 0 {
		t.Errorf("the claims that ran after now are %+v", history.Claims)
	}
}
