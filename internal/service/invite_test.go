package service

import (
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func addUser(t *testing.T, s *Service, name string) Actor {
	t.Helper()
	user := model.User{Name: name}
	var session Session
	err := s.store.Write(t.Context(), func(tx *store.Tx) (err error) {
		if user.ID, err = tx.CreateUser(user, "no password"); err != nil {
			return err
		}
		session, err = startSession(tx, user.ID, Actor{})
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return Actor{user: user, tokenHash: hashToken(session.Token)}
}

func addTeam(t *testing.T, s *Service, captain Actor) (teamID string) {
	t.Helper()
	return addTeamWithHandle(t, s, captain, "team")
}

func addTeamWithHandle(t *testing.T, s *Service, captain Actor, handle string) (teamID string) {
	t.Helper()
	team, err := s.CreateTeam(t.Context(), captain, model.Team{Handle: handle, Name: "Team"})
	if err != nil {
		t.Fatal(err)
	}
	return team.ID
}

func addInvite(t *testing.T, s *Service, captain Actor, teamID string) (token string) {
	t.Helper()
	_, token, err := s.CreateInvite(t.Context(), captain, model.Invite{
		TeamID: teamID, ExpiresAt: time.Now().Add(time.Hour), UsesLeft: 1,
	})
	if err != nil {
		t.Fatal(err)
	}
	return token
}

func TestLastInviteUseJoinsOne(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	token := addInvite(t, s, captain, addTeam(t, s, captain))

	var joined atomic.Int32
	var guests sync.WaitGroup
	count := func(err error) {
		if err == nil {
			joined.Add(1)
		} else if !errors.Is(err, ErrUnusableInvite) {
			t.Error(err)
		}
	}
	member := addUser(t, s, "member")
	guests.Go(func() {
		_, err := s.JoinTeam(t.Context(), member, token)
		count(err)
	})
	for _, name := range []string{"one", "two"} {
		guests.Go(func() {
			_, _, err := s.SignUp(t.Context(), Actor{}, token, name, firstPassword)
			count(err)
		})
	}
	guests.Wait()
	if got := joined.Load(); got != 1 {
		t.Errorf("%d people joined with one use, want 1", got)
	}
}

func TestRefusedInviteKeepsItsUse(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	token := addInvite(t, s, captain, addTeam(t, s, captain))

	if _, err := s.JoinTeam(t.Context(), captain, token); !errors.Is(err, ErrAlreadyMember) {
		t.Errorf("a member got %v", err)
	}
	if _, _, err := s.SignUp(t.Context(), Actor{}, token, "CAPTAIN", firstPassword); !errors.Is(err, ErrNameTaken) {
		t.Errorf("a taken name got %v", err)
	}
	if _, _, err := s.SignUp(t.Context(), Actor{}, token, "guest", firstPassword); err != nil {
		t.Errorf("the only use got %v", err)
	}
}

func TestExpiredInviteIsRefused(t *testing.T) {
	t.Parallel()
	const token = "expired"
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	addInvite(t, s, captain, teamID)
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		_, err := tx.CreateInvite(hashToken(token), model.Invite{
			TeamID: teamID, ExpiresAt: time.Now().Add(-time.Minute), UsesLeft: 1,
			CreatedBy: model.UserIdentity{ID: captain.user.ID},
		})
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.JoinTeam(t.Context(), addUser(t, s, "guest"), token); !errors.Is(err, ErrUnusableInvite) {
		t.Errorf("an expired invite got %v", err)
	}
	invites, err := s.Invites(t.Context(), captain, teamID)
	if err != nil {
		t.Fatal(err)
	}
	if len(invites) != 1 {
		t.Errorf("%d invites listed, want only the usable one", len(invites))
	}
}

func TestDotsAreNoName(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	for _, name := range []string{".", ".."} {
		if _, err := s.CreateFirstUser(t.Context(), name, firstPassword); !errors.Is(err, ErrInvalidName) {
			t.Errorf("a first account named %s got %v", name, err)
		}
	}
	captain := addUser(t, s, "captain")
	token := addInvite(t, s, captain, addTeam(t, s, captain))
	for _, name := range []string{".", ".."} {
		if _, _, err := s.SignUp(t.Context(), Actor{}, token, name, firstPassword); !errors.Is(err, ErrInvalidName) {
			t.Errorf("a sign-up as %s got %v", name, err)
		}
	}
}
