package service

import (
	"errors"
	"slices"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestRemovedMemberIsUnassignedInThatTeam(t *testing.T) {
	s := openEmptyService(t)
	captain, member := addUser(t, s, "captain"), addUser(t, s, "member")
	var teams []string
	var challenges []model.Challenge
	for _, handle := range []string{"team", "others"} {
		teamID := addTeamWithHandle(t, s, captain, handle)
		token := addInvite(t, s, captain, teamID)
		if _, err := s.JoinTeam(t.Context(), member, token); err != nil {
			t.Fatal(err)
		}
		challenge := createChallenge(t, s, captain, teamID)
		// The second request changes nothing.
		for range 2 {
			for _, user := range []Actor{member, captain} {
				if err := s.Assign(t.Context(), captain, challenge.ID, user.user.ID); err != nil {
					t.Fatal(err)
				}
			}
		}
		teams, challenges = append(teams, teamID), append(challenges, challenge)
	}
	if err := s.RemoveMember(t.Context(), captain, teams[0], member.user.ID); err != nil {
		t.Fatal(err)
	}

	if err := s.Assign(t.Context(), captain, challenges[0].ID, member.user.ID); !errors.Is(err, ErrNotAMember) {
		t.Errorf("assigning the removed member got %v", err)
	}
	for i, want := range []int{1, 2} {
		challenge, _, err := s.Challenge(t.Context(), captain, challenges[i].ID)
		if err != nil {
			t.Fatal(err)
		}
		if len(challenge.Assignees) != want {
			t.Errorf("the challenge of team %d has assignees %v, want %d", i+1, challenge.Assignees, want)
		}
	}
	var types []model.EventType
	for _, event := range eventsAfter(t, s, captain, teams[0], 0)[6:] {
		types = append(types, event.Type)
	}
	want := []model.EventType{
		model.EventAssigned, model.EventAssigned, model.EventMemberChanged, model.EventUnassigned,
	}
	if !slices.Equal(types, want) {
		t.Errorf("the last events are %v, want %v", types, want)
	}
}
