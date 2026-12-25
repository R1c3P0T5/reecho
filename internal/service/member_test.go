package service

import (
	"errors"
	"sync"
	"sync/atomic"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestTeamKeepsCaptain(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	first, second := addUser(t, s, "first"), addUser(t, s, "second")
	teamID := addTeam(t, s, first)
	token := addInvite(t, s, first, teamID)
	if _, err := s.JoinTeam(t.Context(), second, token); err != nil {
		t.Fatal(err)
	}
	if _, err := s.SetMemberRole(t.Context(), first, teamID, first.user.ID, model.RoleMember); !errors.Is(err, ErrLastCaptain) {
		t.Errorf("demotion of the only captain got %v", err)
	}
	if _, err := s.SetMemberRole(t.Context(), first, teamID, second.user.ID, model.RoleCaptain); err != nil {
		t.Fatal(err)
	}

	var left atomic.Int32
	var leaving sync.WaitGroup
	for _, captain := range []Actor{first, second} {
		leaving.Go(func() {
			err := s.RemoveMember(t.Context(), captain, teamID, captain.user.ID)
			if err == nil {
				left.Add(1)
			} else if !errors.Is(err, ErrLastCaptain) {
				t.Error(err)
			}
		})
	}
	leaving.Wait()
	if got := left.Load(); got != 1 {
		t.Errorf("%d of two captains left, want 1", got)
	}
}

func TestMemberCanLeave(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain, member := addUser(t, s, "captain"), addUser(t, s, "member")
	teamID := addTeam(t, s, captain)
	token := addInvite(t, s, captain, teamID)
	if _, err := s.JoinTeam(t.Context(), member, token); err != nil {
		t.Fatal(err)
	}
	if err := s.RemoveMember(t.Context(), member, teamID, member.user.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Team(t.Context(), member, teamID); !errors.Is(err, ErrNotFound) {
		t.Errorf("the team answered %v to a former member", err)
	}
}

func TestInviterStaysOnMembership(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	inviter, member := addUser(t, s, "inviter"), addUser(t, s, "member")
	teamID := addTeam(t, s, inviter)
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, inviter, teamID)); err != nil {
		t.Fatal(err)
	}
	if _, err := s.SetMemberRole(t.Context(), inviter, teamID, member.user.ID, model.RoleCaptain); err != nil {
		t.Fatal(err)
	}
	if err := s.RemoveMember(t.Context(), inviter, teamID, inviter.user.ID); err != nil {
		t.Fatal(err)
	}
	team, err := s.Team(t.Context(), member, teamID)
	if err != nil {
		t.Fatal(err)
	}
	want := model.UserIdentity{ID: inviter.user.ID, Name: "inviter"}
	if got := team.Members[0].InvitedBy; got == nil || *got != want {
		t.Errorf("the member was invited by %v, want %v", got, want)
	}
}
