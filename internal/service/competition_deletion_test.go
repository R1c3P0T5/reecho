package service

import (
	"bytes"
	"slices"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestDeletedCompetitionIsRestoredOrPurged(t *testing.T) {
	t.Parallel()
	s, dir := openServiceWithFiles(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	competitionID := challenge.CompetitionID
	claimWork(t, s, captain, challenge.ID, "Leak libc")
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, nil, "@member see this"); err != nil {
		t.Fatal(err)
	}
	saveWriteup(t, s, captain, challenge.ID, 0, "Solved")
	server := newCTFd(t)
	if _, err := s.SetCTFdSource(t.Context(), captain, competitionID, tokenInput(server)); err != nil {
		t.Fatal(err)
	}
	mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "own", "only here")
	original, err := s.Competition(t.Context(), captain, competitionID)
	if err != nil {
		t.Fatal(err)
	}

	bound, _, err := s.CreateAPIToken(t.Context(), captain,
		model.APIToken{TeamID: teamID, Name: "bound", CompetitionID: &competitionID})
	if err != nil {
		t.Fatal(err)
	}
	// Opened before the deletion and written after it.
	archive, err := s.WriteupArchive(t.Context(), captain, competitionID)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteCompetition(t.Context(), captain, competitionID); err != nil {
		t.Fatal(err)
	}
	var written bytes.Buffer
	if err := archive.WriteZip(t.Context(), &written); err == nil || written.Len() != 0 {
		t.Errorf("the archive of the deleted competition wrote %d bytes, %v", written.Len(), err)
	}
	archive.Close()
	if page, err := s.Notifications(t.Context(), member, "", 0, 10); err != nil || len(page.Notifications) != 0 || page.Unread != 0 {
		t.Errorf("the deleted competition still notifies %+v, %v", page, err)
	}
	draft := model.Competition{CompetitionSummary: model.CompetitionSummary{
		TeamID: teamID, Handle: original.Handle, Name: "Again",
	}}
	again, err := s.CreateCompetition(t.Context(), captain, draft)
	if err != nil {
		t.Fatalf("the handle of the deleted competition got %v", err)
	}
	if err := s.RevokeAPIToken(t.Context(), captain, bound.ID); err != nil {
		t.Fatal(err)
	}
	events := teamEventTypes(t, s, captain, teamID)
	if !slices.Contains(events, model.EventAPITokenAdded) || !slices.Contains(events, model.EventAPITokenRevoked) {
		t.Errorf("the activity lost the bound token: %v", events)
	}
	// The claim runs out while the competition is deleted.
	setClock(24 * time.Hour)
	if err := s.write(t.Context(), endExpiredClaims); err != nil {
		t.Fatal(err)
	}
	if events := teamEventTypes(t, s, captain, teamID); slices.Contains(events, model.EventClaimExpired) {
		t.Errorf("a claim of the deleted competition expired: %v", events)
	}
	restored, err := s.RestoreCompetition(t.Context(), captain, competitionID)
	if err != nil || restored.Handle != original.Handle+"-2" || restored.Total != 1 {
		t.Fatalf("the restored competition is %+v, %v", restored, err)
	}
	back, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil || len(back.Claims) != 1 || back.Claims[0].EndedAt == nil {
		t.Errorf("the restored challenge is %+v, %v", back, err)
	}
	if _, err := s.CTFdSource(t.Context(), captain, competitionID); err != nil {
		t.Errorf("the CTFd connection after the restore got %v", err)
	}
	if page, err := s.Notifications(t.Context(), member, "", 0, 10); err != nil || len(page.Notifications) == 0 {
		t.Errorf("the restored competition lost its notifications, %v", err)
	}

	if err := s.DeleteCompetition(t.Context(), captain, competitionID); err != nil {
		t.Fatal(err)
	}
	setClock(48 * time.Hour)
	if err := s.DeleteCompetition(t.Context(), captain, again.ID); err != nil {
		t.Fatal(err)
	}
	setClock(24*time.Hour + deletionRetention - time.Second)
	if err := s.purgeDeleted(t.Context()); err != nil {
		t.Fatal(err)
	}
	if deleted, err := s.DeletedCompetitions(t.Context(), captain, teamID); err != nil || len(deleted) != 2 {
		t.Fatalf("before the 30 days are over there are %+v, %v", deleted, err)
	}
	setClock(24*time.Hour + deletionRetention)
	if err := s.purgeDeleted(t.Context()); err != nil {
		t.Fatal(err)
	}
	deleted, err := s.DeletedCompetitions(t.Context(), captain, teamID)
	if err != nil || len(deleted) != 1 || deleted[0].ID != again.ID {
		t.Errorf("after the purge there are %+v, %v", deleted, err)
	}
	if left := storedFiles(t, s, dir); len(left) != 0 {
		t.Errorf("the directory still holds %q", left)
	}
}

func teamEventTypes(t *testing.T, s *Service, actor Actor, teamID string) (types []model.EventType) {
	t.Helper()
	page, err := s.TeamEvents(t.Context(), actor, teamID, "", 0, 100)
	if err != nil {
		t.Fatal(err)
	}
	for _, event := range page.Events {
		types = append(types, event.Type)
	}
	return types
}

func TestSyncStopsAtDeletionOfCompetition(t *testing.T) {
	s := newSyncedTeam(t, baseChallenges()...)
	reached, release := block(t, s.ctfd)
	defer release()
	ended := make(chan error, 1)
	go func() {
		_, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID)
		ended <- err
	}()
	<-reached
	if err := s.DeleteCompetition(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	// CTFd does not answer, so only the deletion can end the sync.
	select {
	case err := <-ended:
		if err == nil {
			t.Error("the sync of the deleted competition succeeded")
		}
	case <-time.After(10 * time.Second):
		t.Fatal("the sync of the deleted competition goes on reading")
	}
	release()
	if _, err := s.RestoreCompetition(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	if board, err := s.Board(t.Context(), s.captain, s.competition.ID); err != nil || len(board.Challenges) != 0 {
		t.Errorf("the sync added %d challenges, %v", len(board.Challenges), err)
	}
}
