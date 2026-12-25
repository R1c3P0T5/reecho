package service

import (
	"net/http"
	"slices"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestEarlierVersionKeepsItsContent(t *testing.T) {
	t.Parallel()
	const refusedPath = "/files/9f/other.txt"
	remote := ctfdtest.Challenge{
		ID: 1, Name: "RSA", Description: "Factor it.", Files: []string{handoutPath, refusedPath},
		Hints: []ctfdtest.Hint{{ID: 7, Title: "Size", Cost: 50, Content: "The primes are close."}},
	}
	s, _ := newFileTeam(t, remote)
	s.ctfd.SetFile(handoutPath, "one")
	s.ctfd.ServeFile(refusedPath, http.HandlerFunc(refuseFile))
	s.sync(t)
	remote.Description = "Factor them."
	s.ctfd.SetChallenges(remote)
	s.sync(t)
	// The team unlocks the hint while the second version is the current one.
	remote.Hints[0].Unlocked = true
	s.ctfd.SetChallenges(remote)
	s.sync(t)
	remote.Files = nil
	s.ctfd.SetChallenges(remote)
	s.sync(t)
	id := s.challenge(t, "RSA").ID

	read := func(version int64) model.ChallengeRevision {
		t.Helper()
		revision, err := s.ChallengeRevision(t.Context(), s.captain, id, version)
		if err != nil {
			t.Fatal(err)
		}
		return revision
	}
	first := read(1)
	if first.Description != "Factor it." || len(first.Hints) != 1 || first.Hints[0].Content != nil {
		t.Errorf("the first version shows %q with the hints %+v", first.Description, first.Hints)
	}
	if second := read(2); second.Hints[0].Content == nil {
		t.Error("the second version hides the hint that was unlocked during it")
	}
	if len(first.Files) != 2 || first.Files[0].Version == nil || first.Files[1].Version != nil {
		t.Fatalf("the first version has the files %+v", first.Files)
	}
	if got, err := contentOf(t, s.Service, s.captain, first.Files[0].AttachmentID, 1); got != "one" || err != nil {
		t.Errorf("the file that CTFd removed has %q, %v", got, err)
	}
	if current := read(0); current.Version != 3 || len(current.Files) != 0 {
		t.Errorf("the current version is %d with the files %+v", current.Version, current.Files)
	}

	versions, more, err := s.ChallengeVersions(t.Context(), s.captain, id, 3, 1)
	if err != nil {
		t.Fatal(err)
	}
	if !more || len(versions) != 1 || versions[0].Version != 2 || versions[0].Actor.System != model.SystemSync ||
		!slices.Equal(versions[0].Changed, []string{"description"}) {
		t.Errorf("the page before version 3 is %+v, more: %t", versions, more)
	}
}
