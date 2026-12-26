package service

import (
	"errors"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// listedAuthor returns the writeup author that the board shows, marking a named one with a star.
func listedAuthor(t *testing.T, s *Service, actor Actor, challenge model.Challenge) string {
	t.Helper()
	board, err := s.Board(t.Context(), actor, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	for _, listed := range board.Challenges {
		if listed.ID != challenge.ID {
			continue
		}
		switch author := listed.WriteupAuthor; {
		case author == nil:
			return ""
		case author.IsNamed:
			return author.Name + "*"
		default:
			return author.Name
		}
	}
	t.Fatal("the board lacks the challenge")
	return ""
}

func acceptFlag(t *testing.T, s *Service, actor Actor, flag model.Flag) {
	t.Helper()
	if _, err := s.JudgeFlag(t.Context(), actor, flag.ID, model.FlagUnsubmitted, model.FlagAccepted, ""); err != nil {
		t.Fatal(err)
	}
}

func TestDefaultWriteupAuthorSavedFirstAcceptedFlag(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	saver := addMember(t, s, captain, teamID, "saver")
	challenge := createChallenge(t, s, captain, teamID)
	first := saveFlag(t, s, clientOf(t, s, saver, teamID, "laptop"), challenge.ID, "EOF{first}")
	second := saveFlag(t, s, captain, challenge.ID, "EOF{second}")
	if author := listedAuthor(t, s, captain, challenge); author != "" {
		t.Errorf("before the solve the author is %q", author)
	}

	acceptFlag(t, s, captain, second)
	acceptFlag(t, s, captain, first)

	if author := listedAuthor(t, s, captain, challenge); author != "saver" {
		t.Errorf("the author is %q, want the owner of the client that saved the first accepted flag", author)
	}
}

func TestDefaultWriteupAuthorWithoutFlagLastWorker(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	for i, name := range []string{"early", "last"} {
		member := addMember(t, s, captain, teamID, name)
		claim := claimWork(t, s, member, challenge.ID, "Leak")
		setClock(time.Duration(i+1) * time.Minute)
		if _, err := s.ReleaseClaim(t.Context(), member, claim.ID, ""); err != nil {
			t.Fatal(err)
		}
	}

	setState(t, s, challenge.ID, model.StateSolved)

	if author := listedAuthor(t, s, captain, challenge); author != "last" {
		t.Errorf("the author is %q, want who worked on it last", author)
	}
}

func TestNamedWriteupAuthorOutlastsLaterFlag(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	named := addMember(t, s, captain, teamID, "named")
	challenge := createChallenge(t, s, captain, teamID)
	name := func(actor, author Actor) {
		t.Helper()
		if _, err := s.NameWriteupAuthor(t.Context(), actor, challenge.ID, author.user.ID); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.NameWriteupAuthor(t.Context(), captain, challenge.ID, named.user.ID); !errors.Is(err, ErrChallengeUnsolved) {
		t.Errorf("naming an author of an unsolved challenge got %v", err)
	}
	setState(t, s, challenge.ID, model.StateSolved)

	name(captain, named)
	// A repeat tells nobody again.
	name(captain, named)
	acceptFlag(t, s, captain, saveFlag(t, s, captain, challenge.ID, "EOF{late}"))

	if author := listedAuthor(t, s, captain, challenge); author != "named*" {
		t.Errorf("the author is %q, want the named one", author)
	}
	if count := countType(unreadTypes(t, s, named), model.EventWriteupAuthorChanged); count != 1 {
		t.Errorf("the named member got %d notifications, want 1", count)
	}
	name(captain, captain)
	if count := countType(unreadTypes(t, s, captain), model.EventWriteupAuthorChanged); count != 0 {
		t.Error("naming oneself notifies")
	}

	author, err := s.ResetWriteupAuthor(t.Context(), named, challenge.ID)
	if err != nil || author == nil || author.Name != "captain" || author.IsNamed {
		t.Fatalf("after the return to the default the author is %+v, %v", author, err)
	}
	if _, err := s.ResetWriteupAuthor(t.Context(), named, challenge.ID); err != nil {
		t.Fatal(err)
	}
	events, _, err := s.ChallengeEvents(t.Context(), captain, challenge.ID, 0, 100)
	if err != nil {
		t.Fatal(err)
	}
	var changes int
	for _, event := range events {
		if event.Type == model.EventWriteupAuthorChanged {
			changes++
		}
	}
	if changes != 3 {
		t.Errorf("%d events tell of 3 changes", changes)
	}
}

func countType(types []model.EventType, wanted model.EventType) (count int) {
	for _, each := range types {
		if each == wanted {
			count++
		}
	}
	return count
}

func TestWriteupAuthorWhoLeftIsNobody(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	solver := addMember(t, s, captain, teamID, "solver")
	named := addMember(t, s, captain, teamID, "named")
	challenge := createChallenge(t, s, captain, teamID)
	acceptFlag(t, s, captain, saveFlag(t, s, solver, challenge.ID, "EOF{mine}"))
	if _, err := s.NameWriteupAuthor(t.Context(), captain, challenge.ID, named.user.ID); err != nil {
		t.Fatal(err)
	}
	remove := func(member Actor) {
		t.Helper()
		if err := s.RemoveMember(t.Context(), captain, teamID, member.user.ID); err != nil {
			t.Fatal(err)
		}
	}

	remove(named)
	if author := listedAuthor(t, s, captain, challenge); author != "solver" {
		t.Errorf("after the named member left the author is %q, want the default", author)
	}
	remove(solver)
	if author := listedAuthor(t, s, captain, challenge); author != "" {
		t.Errorf("after the solver left the author is %q, want nobody", author)
	}
}

func TestUnassignedWriteupIsNotTakenOver(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	first := addMember(t, s, captain, teamID, "first")
	challenge := createChallenge(t, s, captain, teamID)
	setState(t, s, challenge.ID, model.StateSolved)
	take := func(member Actor) error {
		_, err := s.NameUnassignedWriteupAuthor(t.Context(), member, challenge.ID, member.user.ID)
		return err
	}

	if err := take(first); err != nil {
		t.Fatal(err)
	}
	if err := take(captain); !errors.Is(err, ErrWriteupAuthorAssigned) {
		t.Errorf("taking a writeup that has an author got %v", err)
	}
	if author := listedAuthor(t, s, captain, challenge); author != "first*" {
		t.Errorf("the author is %q, want who took it first", author)
	}
}

func TestWriteupAuthorStaysInTeam(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	setState(t, s, challenge.ID, model.StateSolved)
	stranger := addUser(t, s, "stranger")
	addTeamWithHandle(t, s, stranger, "others")

	if _, err := s.NameWriteupAuthor(t.Context(), captain, challenge.ID, stranger.user.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("naming a member of another team got %v", err)
	}
	if _, err := s.NameWriteupAuthor(t.Context(), stranger, challenge.ID, stranger.user.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("another team naming an author got %v", err)
	}
	if _, err := s.ResetWriteupAuthor(t.Context(), stranger, challenge.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("another team returning to the default got %v", err)
	}
}
