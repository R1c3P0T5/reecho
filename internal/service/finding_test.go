package service

import (
	"errors"
	"slices"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func addFinding(t *testing.T, s *Service, actor Actor, challengeID, title string, basedOn ...int64) model.Finding {
	t.Helper()
	finding, err := s.AddFinding(t.Context(), actor, challengeID, model.Finding{Title: title, BasedOn: basedOn})
	if err != nil {
		t.Fatal(err)
	}
	return finding
}

func findingsOf(t *testing.T, s *Service, actor Actor, challengeID string) []model.Finding {
	t.Helper()
	challenge, _, err := s.Challenge(t.Context(), actor, challengeID)
	if err != nil {
		t.Fatal(err)
	}
	return challenge.Findings
}

func TestFindingBuildsOnEarlierOnes(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
	addFinding(t, s, captain, challenge.ID, "Overflows the heap")
	if third := addFinding(t, s, captain, challenge.ID, "Gets a shell", 2, 1, 2); !slices.Equal(third.BasedOn, []int64{1, 2}) {
		t.Errorf("the third finding builds on %v", third.BasedOn)
	}
	for _, number := range []int64{0, 2, 3} {
		_, err := s.EditFinding(t.Context(), captain, challenge.ID, 2,
			model.FindingEdit{Version: 1, BasedOn: []int64{number}})
		if !errors.Is(err, ErrInvalidBasedOn) {
			t.Errorf("finding 2 building on %d got %v", number, err)
		}
	}
}

func TestFindingEditKeepsReplacedContent(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	other := createChallenge(t, s, captain, teamID)
	for _, id := range []string{challenge.ID, challenge.ID, other.ID, other.ID} {
		addFinding(t, s, captain, id, "Leaks a pointer")
	}

	for _, edit := range []struct {
		by              Actor
		challenge       string
		number, version int64
		title           string
	}{
		{member, challenge.ID, 2, 1, "Leaks the stack"},
		{captain, challenge.ID, 2, 2, "Leaks the heap"},
		{member, challenge.ID, 1, 1, "Leaks libc"},
		{member, other.ID, 2, 1, "Leaks nothing"},
	} {
		_, err := s.EditFinding(t.Context(), edit.by, edit.challenge, edit.number,
			model.FindingEdit{Version: edit.version, Title: &edit.title})
		if err != nil {
			t.Fatal(err)
		}
	}
	_, err := s.EditFinding(t.Context(), member, challenge.ID, 2, model.FindingEdit{Version: 2, Title: new("Mine")})
	if !errors.Is(err, ErrVersionConflict) {
		t.Errorf("an edit of the old version got %v", err)
	}

	revisions, err := s.FindingRevisions(t.Context(), captain, challenge.ID, 2)
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, r := range revisions {
		got = append(got, r.Title+" replaced by "+r.Replaced.Actor.User.Name)
	}
	if want := []string{"Leaks a pointer replaced by member", "Leaks the stack replaced by captain"}; !slices.Equal(got, want) {
		t.Errorf("the revisions are %q, want %q", got, want)
	}
	findings := findingsOf(t, s, captain, challenge.ID)
	if edited := findings[1]; edited.Title != "Leaks the heap" || edited.Actor.User.Name != "captain" ||
		edited.LastEdit == nil || edited.LastEdit.Actor.User.Name != "captain" {
		t.Errorf("the edited finding is %+v", edited)
	}
	others := findingsOf(t, s, captain, other.ID)
	if others[0].LastEdit != nil || others[1].LastEdit == nil {
		t.Errorf("the other challenge has the edits %+v and %+v, want only the second", others[0].LastEdit, others[1].LastEdit)
	}
}

func TestFindingFromBeforeUpdate(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	edit := func(edit model.ChallengeEdit) {
		t.Helper()
		if _, err := s.EditChallenge(t.Context(), captain, challenge.ID, edit); err != nil {
			t.Fatal(err)
		}
	}
	addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
	addFinding(t, s, captain, challenge.ID, "Overflows the heap")
	verdict := model.Verdict{Finding: 2, Status: model.FindingClosed, Reason: new(model.CloseReason("dead_end")), Note: "Tried"}
	if _, err := s.JudgeFinding(t.Context(), captain, challenge.ID, 1, verdict); err != nil {
		t.Fatal(err)
	}
	edit(model.ChallengeEdit{Version: 1, Description: new("New binary")})
	addFinding(t, s, captain, challenge.ID, "Still leaks")
	edit(model.ChallengeEdit{Version: 2, Name: new("Renamed"), Category: new("pwn")})
	edit(model.ChallengeEdit{Version: 3, Connection: new("nc example 1")})
	edit(model.ChallengeEdit{Version: 4, Points: new(new(int64(100)))})

	current, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	if current.Version != 4 || current.ContentVersion != 2 || current.ContentUpdatedAt == nil {
		t.Errorf("the challenge has version %d, content version %d from %v",
			current.Version, current.ContentVersion, current.ContentUpdatedAt)
	}
	var got []bool
	for _, finding := range current.Findings {
		got = append(got, finding.BeforeUpdate)
	}
	if want := []bool{true, false, false}; !slices.Equal(got, want) {
		t.Errorf("before the update: %v, want %v with the second one closed", got, want)
	}
}

func TestConfirmationAfterUpdateClearsMark(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
	judge := func(version int64, status model.FindingStatus) {
		t.Helper()
		verdict := model.Verdict{Finding: 1, Status: status, Note: "Checked"}
		if _, err := s.JudgeFinding(t.Context(), captain, challenge.ID, version, verdict); err != nil {
			t.Fatal(err)
		}
	}
	wantMark := func(when string, want bool) {
		t.Helper()
		if got := findingsOf(t, s, captain, challenge.ID)[0].BeforeUpdate; got != want {
			t.Errorf("%s: before_update is %t, want %t", when, got, want)
		}
	}
	judge(1, model.FindingConfirmed)
	edit := model.ChallengeEdit{Version: 1, Description: new("New binary")}
	if _, err := s.EditChallenge(t.Context(), captain, challenge.ID, edit); err != nil {
		t.Fatal(err)
	}
	wantMark("confirmed before the change", true)
	judge(2, model.FindingOpen)
	wantMark("reopened", true)
	judge(3, model.FindingConfirmed)
	wantMark("confirmed again", false)
	if _, err := s.UndoVerdict(t.Context(), captain, challenge.ID, 1, 4); err != nil {
		t.Fatal(err)
	}
	wantMark("after the undo", true)
}

func TestFindingsOfChallengeAreBounded(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		for number := range int64(maxFindingsOfChallenge - 1) {
			finding := model.Finding{Number: number + 1, BasedOn: []int64{}, At: tx.Now(), Status: model.FindingOpen, Version: 1}
			finding.Actor.User.ID = captain.user.ID
			if err := tx.CreateFinding(challenge, finding); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	var basedOn []int64
	for number := range int64(maxBasedOn + 1) {
		basedOn = append(basedOn, number+1)
	}
	draft := model.Finding{Title: "Gets a shell", BasedOn: basedOn}
	if _, err := s.AddFinding(t.Context(), captain, challenge.ID, draft); !errors.Is(err, ErrInvalidBasedOn) {
		t.Errorf("a finding that builds on %d got %v", len(basedOn), err)
	}
	addFinding(t, s, captain, challenge.ID, "Gets a shell", basedOn[1:]...)
	if _, err := s.AddFinding(t.Context(), captain, challenge.ID, draft); !errors.Is(err, ErrTooManyFindings) {
		t.Errorf("finding %d of the challenge got %v", maxFindingsOfChallenge+1, err)
	}
}
