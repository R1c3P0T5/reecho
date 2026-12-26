package service

import (
	"math"
	"slices"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func TestDeletedTeamIsRestoredOrPurged(t *testing.T) {
	t.Parallel()
	s, dir := openServiceWithFiles(t)
	setClock := stopClock(s)
	captain, other := addUser(t, s, "captain"), addUser(t, s, "other")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, other, "others")
	member := addMember(t, s, captain, teamID, "member")
	challenge, otherChallenge := createChallenge(t, s, captain, teamID), createChallenge(t, s, other, otherTeamID)

	// These rows refer to tokens and events without a cascade.
	client := clientOf(t, s, captain, teamID, "laptop")
	claimWork(t, s, client, challenge.ID, "Leak libc")
	finding := addFinding(t, s, client, challenge.ID, "Overflow")
	addFinding(t, s, client, challenge.ID, "Canary", finding.Number)
	if _, err := s.AddComment(t.Context(), client, challenge.ID, nil, "@member see this"); err != nil {
		t.Fatal(err)
	}
	if page, err := s.Notifications(t.Context(), member, "", 0, 10); err != nil || len(page.Notifications) == 0 {
		t.Fatalf("the member has no notification to delete, %v", err)
	}
	saveWriteup(t, s, client, challenge.ID, 0, "Solved")
	server := newCTFd(t)
	if _, err := s.SetCTFdSource(t.Context(), captain, challenge.CompetitionID, tokenInput(server)); err != nil {
		t.Fatal(err)
	}
	mustAddFile(t, s, client, challenge.ID, model.SourceTeam, "shared", "in both teams")
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "own", "in one team")
	kept := mustAddFile(t, s, other, otherChallenge.ID, model.SourceTeam, "shared", "in both teams")
	// The claim expires in the transaction that deletes its team.
	setClock(24 * time.Hour)

	if err := s.DeleteTeam(t.Context(), captain, teamID); err != nil {
		t.Fatal(err)
	}
	if page, err := s.Notifications(t.Context(), member, "", 0, 10); err != nil || len(page.Notifications) != 0 || page.Unread != 0 {
		t.Errorf("the deleted team still notifies %+v, %v", page, err)
	}
	again, err := s.CreateTeam(t.Context(), captain, model.Team{Handle: "team", Name: "Again"})
	if err != nil {
		t.Fatalf("the handle of the deleted team got %v", err)
	}
	restored, err := s.RestoreTeam(t.Context(), captain, teamID)
	if err != nil || restored.Handle != "team-2" || len(restored.Members) != 2 {
		t.Fatalf("the restored team is %+v, %v", restored, err)
	}
	if page, err := s.Notifications(t.Context(), member, "", 0, 10); err != nil || len(page.Notifications) == 0 {
		t.Errorf("the restored team lost its notifications, %v", err)
	}

	if err := s.DeleteTeam(t.Context(), captain, teamID); err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteTeam(t.Context(), captain, again.ID); err != nil {
		t.Fatal(err)
	}
	setClock(24*time.Hour + deletionRetention - time.Second)
	if err := s.purgeDeleted(t.Context()); err != nil {
		t.Fatal(err)
	}
	if deleted, err := s.DeletedTeams(t.Context(), captain); err != nil || len(deleted) != 2 {
		t.Fatalf("before the 30 days are over there are %+v, %v", deleted, err)
	}
	setClock(24*time.Hour + deletionRetention)
	if err := s.purgeDeleted(t.Context()); err != nil {
		t.Fatal(err)
	}

	if left := storedFiles(t, s, dir); !slices.Equal(left, []string{hashOf("in both teams")}) {
		t.Errorf("the directory holds %q, want only the content that the other team has", left)
	}
	if got, err := contentOf(t, s, other, kept.ID, 1); got != "in both teams" || err != nil {
		t.Errorf("the attachment of the other team holds %q, %v", got, err)
	}
	err = s.store.Read(t.Context(), func(tx *store.Tx) error {
		events, err := tx.SystemEventsBefore(math.MaxInt64, nil, 1)
		if err != nil {
			return err
		}
		if len(events) != 1 || events[0].Type != model.EventTeamPurged || events[0].Actor != nil || events[0].Data["handle"] == nil {
			t.Errorf("the system log ends with %+v", events)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

func TestPasswordResetRevokesTokensOfDeletedTeam(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	_, token := addClient(t, s, captain, model.APIToken{TeamID: teamID, Name: "laptop"})
	if err := s.DeleteTeam(t.Context(), captain, teamID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ResetPassword(t.Context(), "captain", "another long password"); err != nil {
		t.Fatal(err)
	}
	// The reset ended the session, and restoring takes a new one with a password of the user's own.
	session, _, err := s.LogIn(t.Context(), Actor{}, "captain", "another long password")
	if err != nil {
		t.Fatal(err)
	}
	captain, err = s.Authenticate(t.Context(), session.Token, "")
	if err != nil {
		t.Fatal(err)
	}
	if err := s.ChangePassword(t.Context(), captain, "another long password", "a third long password"); err != nil {
		t.Fatal(err)
	}
	captain, err = s.Authenticate(t.Context(), session.Token, "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.RestoreTeam(t.Context(), captain, teamID); err != nil {
		t.Fatal(err)
	}
	if client, err := s.AuthenticateAPIToken(t.Context(), token, ""); err != nil || client.LoggedIn() {
		t.Errorf("the token from before the reset works after the restore, %v", err)
	}
}

func TestSyncWritesNothingIntoDeletedTeam(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	reached, release := block(t, s.ctfd)
	ended := make(chan error, 1)
	go func() {
		_, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID)
		ended <- err
	}()
	<-reached
	if err := s.DeleteTeam(t.Context(), s.captain, s.teamID); err != nil {
		t.Fatal(err)
	}
	release()
	if err := <-ended; err == nil {
		t.Error("the sync of the deleted team succeeded")
	}
	if _, err := s.RestoreTeam(t.Context(), s.captain, s.teamID); err != nil {
		t.Fatal(err)
	}
	if board, err := s.Board(t.Context(), s.captain, s.competition.ID); err != nil || len(board.Challenges) != 0 {
		t.Errorf("the sync added %d challenges to the deleted team, %v", len(board.Challenges), err)
	}
}
