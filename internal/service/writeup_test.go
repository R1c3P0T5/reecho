package service

import (
	"errors"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func saveWriteup(t *testing.T, s *Service, actor Actor, challengeID string, version int64, text string) model.Writeup {
	t.Helper()
	writeup, err := s.SaveWriteup(t.Context(), actor, challengeID, version, text)
	if err != nil {
		t.Fatal(err)
	}
	return writeup
}

func TestWriteupWriteKeepsNewerText(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	// Two writers start from a challenge without a writeup.
	saveWriteup(t, s, captain, challenge.ID, 0, "Theirs")
	for _, refused := range []struct {
		version int64
		text    string
		want    error
	}{
		{0, "Mine", ErrVersionConflict},
		{2, "Mine", ErrVersionConflict},
		{1, "", ErrInvalidWriteup},
		{1, " \n", ErrInvalidWriteup},
		// Fewer characters than the limit, and more bytes.
		{1, strings.Repeat("旗", maxMarkdownBytes/3+1), ErrInvalidWriteup},
	} {
		if _, err := s.SaveWriteup(t.Context(), captain, challenge.ID, refused.version, refused.text); !errors.Is(err, refused.want) {
			t.Errorf("a write of %d bytes on version %d got %v, want %v", len(refused.text), refused.version, err, refused.want)
		}
	}
	if got, err := s.Writeup(t.Context(), captain, challenge.ID, 0); err != nil || got.Version != 1 || got.Text != "Theirs" {
		t.Errorf("the writeup is %+v, %v", got, err)
	}
}

func TestRepeatedWriteupChangesNothing(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	saveWriteup(t, s, captain, challenge.ID, 0, "Leak, then overwrite.")
	before := lastSeq(t, s, captain, teamID)
	// A client that lost the answer repeats the write with the version that it had.
	if retried := saveWriteup(t, s, captain, challenge.ID, 0, "Leak, then overwrite."); retried.Version != 1 {
		t.Errorf("the retry made version %d", retried.Version)
	}
	if events := eventsAfter(t, s, captain, teamID, before); len(events) != 0 {
		t.Errorf("the retry added the events %v", eventTypes(events))
	}
}

func TestEarlierWriteupVersionStaysReadable(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	client := clientOf(t, s, captain, teamID, "laptop")
	saveWriteup(t, s, captain, challenge.ID, 0, "A page of work")
	saveWriteup(t, s, client, challenge.ID, 1, "x")

	got, err := s.Writeup(t.Context(), captain, challenge.ID, 1)
	if err != nil || got.Text != "A page of work" || got.Actor.Client != nil {
		t.Errorf("version 1 is %+v, %v", got, err)
	}
	if _, err := s.Writeup(t.Context(), captain, challenge.ID, 3); !errors.Is(err, ErrNotFound) {
		t.Errorf("a version that nobody wrote got %v", err)
	}
	// Pages of one version reach the oldest.
	var listed []int64
	for before, more := int64(0), true; more; before = listed[len(listed)-1] {
		var page []model.WriteupVersion
		page, more, err = s.WriteupVersions(t.Context(), captain, challenge.ID, before, 1)
		if err != nil || len(page) != 1 {
			t.Fatalf("the page before %d is %+v, %v", before, page, err)
		}
		listed = append(listed, page[0].Version)
	}
	if !slices.Equal(listed, []int64{2, 1}) {
		t.Errorf("the pages have the versions %v", listed)
	}
	shown, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil || shown.Writeup == nil || shown.Writeup.Version != 2 || nameOf(shown.Writeup.Actor) != "captain / laptop" {
		t.Errorf("the challenge tells of the writeup %+v, %v", shown.Writeup, err)
	}
}

func TestWriteupClaimRestart(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	started := claimWork(t, s, captain, challenge.ID, "Write it up")
	setClock(20 * time.Minute)
	saveWriteup(t, s, captain, challenge.ID, 0, "Leak, then overwrite.")
	got, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	if want := started.ExpiresAt.Add(20 * time.Minute); !got.Claims[0].ExpiresAt.Equal(want) {
		t.Errorf("the claim expires at %v, want %v", got.Claims[0].ExpiresAt, want)
	}
}

func TestFinishedChallengeTakesWriteup(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	competition, err := s.CreateCompetition(t.Context(), captain, model.Competition{CompetitionSummary: model.CompetitionSummary{
		TeamID: teamID, Handle: "ended", Name: "CTF", EndsAt: new(time.Now().Add(-time.Hour)),
	}})
	if err != nil {
		t.Fatal(err)
	}
	draft := model.Challenge{CompetitionID: competition.ID}
	draft.Name = "Baby pwn"
	challenge, err := s.CreateChallenge(t.Context(), captain, draft)
	if err != nil {
		t.Fatal(err)
	}
	client := clientOf(t, s, captain, teamID, "laptop")
	states := []model.ChallengeState{model.StateSolved, model.StateClosed}
	for version, state := range slices.All(states) {
		setState(t, s, challenge.ID, state)
		saveWriteup(t, s, client, challenge.ID, int64(version), "Written as "+string(state))
	}
}
