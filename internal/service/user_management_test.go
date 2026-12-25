package service

import (
	"errors"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const ownPassword = "another horse"

// newAdministrator returns the first user after the required change of password.
func newAdministrator(t *testing.T, s *Service) Actor {
	t.Helper()
	admin, _ := logInAs(t, s, "admin", firstPassword)
	if err := s.ChangePassword(t.Context(), admin, firstPassword, ownPassword); err != nil {
		t.Fatal(err)
	}
	admin.user.PasswordChangeRequired = false
	return admin
}

func TestResetLinkExpiresAndIsReplaced(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	start := time.Now()
	now := start
	s.store.Now = func() time.Time { return now }
	admin := newAdministrator(t, s)
	forgetful := addUser(t, s, "forgetful")
	create := func() string {
		t.Helper()
		token, _, err := s.CreateResetLink(t.Context(), admin, forgetful.user.ID, ownPassword)
		if err != nil {
			t.Fatal(err)
		}
		return token
	}
	refused := func(token, what string) {
		t.Helper()
		err := s.ResetPasswordByLink(t.Context(), Actor{}, token, "a new horse")
		if !errors.Is(err, ErrUnusableResetLink) {
			t.Errorf("%s link gave %v", what, err)
		}
	}

	older, newer := create(), create()
	refused(older, "a replaced")
	now = start.Add(resetLinkLifetime + time.Second)
	refused(newer, "an expired")

	ended := create()
	if err := s.DisableUser(t.Context(), admin, forgetful.user.ID, ownPassword); err != nil {
		t.Fatal(err)
	}
	if err := s.EnableUser(t.Context(), admin, forgetful.user.ID, ownPassword); err != nil {
		t.Fatal(err)
	}
	refused(ended, "a link from before the disabling")

	ended = create()
	if _, err := s.ResetPassword(t.Context(), "forgetful", "from the server"); err != nil {
		t.Fatal(err)
	}
	refused(ended, "a link from before reecho passwd")
}

func TestAdministratorRemains(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	admin := newAdministrator(t, s)
	if err := s.RemoveAdministrator(t.Context(), admin, admin.user.ID, ownPassword); !errors.Is(err, ErrLastAdministrator) {
		t.Errorf("the only administrator giving up the role gave %v", err)
	}
	if err := s.DisableUser(t.Context(), admin, admin.user.ID, ownPassword); !errors.Is(err, ErrOwnAccount) {
		t.Errorf("disabling the own account gave %v", err)
	}

	second, _ := logInAs(t, s, "admin", ownPassword)
	other := addUser(t, s, "other")
	if err := s.AddAdministrator(t.Context(), admin, other.user.ID, ownPassword); err != nil {
		t.Fatal(err)
	}
	if err := s.RemoveAdministrator(t.Context(), admin, admin.user.ID, ownPassword); err != nil {
		t.Fatal(err)
	}
	// A request that authenticated before the role was taken still carries it.
	err := s.DisableUser(t.Context(), second, other.user.ID, ownPassword)
	if !errors.Is(err, ErrNotFound) {
		t.Errorf("a former administrator disabling the last one gave %v", err)
	}
}

func TestDisabledAccountStopsActing(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	admin := newAdministrator(t, s)
	leader := addUser(t, s, "leader")
	teamID := addTeam(t, s, leader)
	challenge := createChallenge(t, s, leader, teamID)
	claimWork(t, s, leader, challenge.ID, "Leak libc")
	invite := addInvite(t, s, leader, teamID)
	other := addUser(t, s, "other")

	if err := s.DisableUser(t.Context(), admin, leader.user.ID, ownPassword); err != nil {
		t.Fatal(err)
	}
	if _, err := s.JoinTeam(t.Context(), other, invite); !errors.Is(err, ErrUnusableInvite) {
		t.Errorf("an invite of the disabled account gave %v", err)
	}
	err := s.store.Read(t.Context(), func(tx *store.Tx) error {
		claims, err := tx.ActiveClaims(challenge.CompetitionID)
		if len(claims) != 0 {
			t.Errorf("the claims of the disabled account still run: %+v", claims)
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := s.EnableUser(t.Context(), admin, leader.user.ID, ownPassword); err != nil {
		t.Fatal(err)
	}
	if _, err := s.JoinTeam(t.Context(), other, invite); err != nil {
		t.Errorf("the invite gave %v after enabling", err)
	}
}

func TestTeamKeepsEnabledCaptain(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	admin := newAdministrator(t, s)
	leader, deputy, member := addUser(t, s, "leader"), addUser(t, s, "deputy"), addUser(t, s, "member")
	teamID := addTeam(t, s, leader)
	for _, joining := range []Actor{deputy, member} {
		if _, err := s.JoinTeam(t.Context(), joining, addInvite(t, s, leader, teamID)); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.SetMemberRole(t.Context(), leader, teamID, deputy.user.ID, model.RoleCaptain); err != nil {
		t.Fatal(err)
	}
	disable := func(user Actor) {
		t.Helper()
		if err := s.DisableUser(t.Context(), admin, user.user.ID, ownPassword); err != nil {
			t.Fatal(err)
		}
	}

	disable(deputy)
	_, err := s.SetMemberRole(t.Context(), leader, teamID, leader.user.ID, model.RoleMember)
	if !errors.Is(err, ErrLastCaptain) {
		t.Errorf("the only enabled captain giving up the role gave %v", err)
	}
	if err := s.RemoveMember(t.Context(), leader, teamID, leader.user.ID); !errors.Is(err, ErrLastCaptain) {
		t.Errorf("the only enabled captain leaving gave %v", err)
	}
	disable(leader)
	if err := s.RemoveMember(t.Context(), member, teamID, member.user.ID); err != nil {
		t.Errorf("a member leaving a team without an enabled captain gave %v", err)
	}
}

func TestNewAdministratorHasNoResetLink(t *testing.T) {
	t.Parallel()
	s := openServiceWithAdmin(t)
	admin := newAdministrator(t, s)
	other := addUser(t, s, "other")
	token, _, err := s.CreateResetLink(t.Context(), admin, other.user.ID, ownPassword)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.AddAdministrator(t.Context(), admin, other.user.ID, ownPassword); err != nil {
		t.Fatal(err)
	}
	if _, err := s.LookUpResetLink(t.Context(), token); !errors.Is(err, ErrUnusableResetLink) {
		t.Errorf("the reset link of the new administrator gave %v", err)
	}
}
