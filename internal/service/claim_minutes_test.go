package service

import (
	"errors"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestRenewalTakesTeamTime(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	for _, minutes := range []int64{14, 24*60 + 1} {
		_, err := s.UpdateTeam(t.Context(), captain, teamID, model.TeamEdit{ClaimMinutes: &minutes})
		if !errors.Is(err, ErrInvalidTeamClaimMinutes) {
			t.Errorf("a claim time of %d minutes was taken with error %v", minutes, err)
		}
	}
	defaulted, given := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	first := claimWork(t, s, captain, defaulted.ID, "")
	long, _, err := s.ClaimWork(t.Context(), captain, given.ID, nil, nil, new(int64(200)))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.UpdateTeam(t.Context(), captain, teamID, model.TeamEdit{ClaimMinutes: new(int64(120))}); err != nil {
		t.Fatal(err)
	}

	for claim, want := range map[string]int64{first.ID: 120, long.Claim.ID: 200} {
		renewed, err := s.RenewClaim(t.Context(), captain, claim)
		if err != nil {
			t.Fatal(err)
		}
		if renewed.Minutes != want || renewed.ExpiresAt.Sub(renewed.StartedAt) != time.Duration(want)*time.Minute {
			t.Errorf("the renewed claim has %d minutes, want %d", renewed.Minutes, want)
		}
	}
	// A write renews through another query.
	draft := model.Finding{Title: "Leaks libc"}
	if _, err := s.UpdateTeam(t.Context(), captain, teamID, model.TeamEdit{ClaimMinutes: new(int64(90))}); err != nil {
		t.Fatal(err)
	}
	for challengeID, want := range map[string]int64{defaulted.ID: 90, given.ID: 200} {
		if _, err := s.AddFinding(t.Context(), captain, challengeID, draft); err != nil {
			t.Fatal(err)
		}
		got, _, err := s.Challenge(t.Context(), captain, challengeID)
		if err != nil {
			t.Fatal(err)
		}
		if got.Claims[0].Minutes != want {
			t.Errorf("the write left %d minutes, want %d", got.Claims[0].Minutes, want)
		}
	}
}
