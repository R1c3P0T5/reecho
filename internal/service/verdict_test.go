package service

import (
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestVerdicts(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge, other := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	addFinding(t, s, captain, other.ID, "Elsewhere")
	for _, title := range []string{"Leaks a pointer", "Prints an address", "Overflows the heap"} {
		addFinding(t, s, captain, challenge.ID, title)
	}
	deadEnd, duplicate := new(model.CloseReason("dead_end")), new(model.ReasonDuplicate)
	for _, step := range []struct {
		version    int64
		verdict    model.Verdict
		err        error
		overturned bool
	}{
		{version: 1, verdict: model.Verdict{Finding: 1, Status: "confirmed", Note: " "}, err: ErrVerdictNoteRequired},
		{version: 1, verdict: model.Verdict{Finding: 1, Status: "closed", Note: "a"}, err: ErrCloseReasonRequired},
		{version: 1, verdict: model.Verdict{Finding: 1, Status: "confirmed", Reason: deadEnd, Note: "a"}, err: ErrInvalidVerdict},
		{version: 1, verdict: model.Verdict{Finding: 1, Status: "solved", Note: "a"}, err: ErrInvalidVerdict},
		{version: 1, verdict: model.Verdict{Finding: 1, Status: "closed", Reason: new(model.CloseReason("boring")), Note: "a"}, err: ErrInvalidVerdict},
		{version: 1, verdict: model.Verdict{Finding: 1, Status: "confirmed", Note: "a"}},
		{version: 1, verdict: model.Verdict{Finding: 1, Status: "open", Note: "b"}, err: ErrVersionConflict},
		{version: 2, verdict: model.Verdict{Finding: 1, Status: "confirmed", Note: "b"}, err: ErrInvalidVerdict},
		{version: 2, verdict: model.Verdict{Finding: 1, Status: "closed", Reason: duplicate, DuplicateOf: new(int64(2)), Note: "b"}, err: ErrInvalidDuplicate},
		{version: 2, verdict: model.Verdict{Finding: 1, Status: "closed", Reason: deadEnd, Note: "b"}, overturned: true},
		{version: 3, verdict: model.Verdict{Finding: 1, Status: "open", Note: "c"}, overturned: true},
		{version: 1, verdict: model.Verdict{Finding: 2, Status: "closed", Reason: duplicate, Note: "d"}, err: ErrInvalidDuplicate},
		{version: 1, verdict: model.Verdict{Finding: 2, Status: "closed", Reason: duplicate, DuplicateOf: new(int64(2)), Note: "d"}, err: ErrInvalidDuplicate},
		{version: 1, verdict: model.Verdict{Finding: 2, Status: "closed", Reason: duplicate, DuplicateOf: new(int64(4)), Note: "d"}, err: ErrInvalidDuplicate},
		{version: 1, verdict: model.Verdict{Finding: 2, Status: "closed", Reason: duplicate, DuplicateOf: new(int64(1)), Note: "d"}},
		{version: 4, verdict: model.Verdict{Finding: 1, Status: "closed", Reason: duplicate, DuplicateOf: new(int64(2)), Note: "e"}, err: ErrInvalidDuplicate},
		{version: 4, verdict: model.Verdict{Finding: 1, Status: "confirmed", Note: "e"}},
	} {
		finding, err := s.JudgeFinding(t.Context(), captain, challenge.ID, step.version, step.verdict)
		if !errors.Is(err, step.err) {
			t.Errorf("%+v got %v, want %v", step.verdict, err, step.err)
		}
		if err == nil && (finding.Status != step.verdict.Status || finding.Overturned != step.overturned) {
			t.Errorf("%+v left the finding %s, overturned %t", step.verdict, finding.Status, finding.Overturned)
		}
	}

	if findingsOf(t, s, captain, other.ID)[0].Overturned {
		t.Error("a finding of another challenge is overturned")
	}
	_, err := s.EditFinding(t.Context(), captain, challenge.ID, 1, model.FindingEdit{Version: 5, Title: new("Other")})
	if !errors.Is(err, ErrFindingNotOpen) {
		t.Errorf("an edit of a confirmed finding got %v", err)
	}
	var notes []string
	for _, verdict := range findingsOf(t, s, captain, challenge.ID)[0].Verdicts {
		notes = append(notes, verdict.Note)
	}
	if want := []string{"a", "b", "c", "e"}; !slices.Equal(notes, want) {
		t.Errorf("the verdicts of the first finding are %q, want %q", notes, want)
	}
}

func TestUndoneVerdictCountsForNothing(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	for _, title := range []string{"Leaks a pointer", "Prints an address", "Overflows the heap"} {
		addFinding(t, s, captain, challenge.ID, title)
	}
	judge := func(finding, version int64, status model.FindingStatus, reason *model.CloseReason) {
		t.Helper()
		verdict := model.Verdict{Finding: finding, Status: status, Reason: reason, Note: "Tried"}
		if _, err := s.JudgeFinding(t.Context(), member, challenge.ID, version, verdict); err != nil {
			t.Fatal(err)
		}
	}
	judge(1, 1, model.FindingClosed, new(model.ReasonDeadEnd))
	judge(1, 2, model.FindingConfirmed, nil)
	judge(2, 1, model.FindingConfirmed, nil)
	judge(3, 1, model.FindingConfirmed, nil)
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, new(int64(2)), "Works here"); err != nil {
		t.Fatal(err)
	}
	before := lastSeq(t, s, captain, teamID)

	for _, refused := range []struct {
		actor            Actor
		finding, version int64
		err              error
	}{
		{actor: captain, finding: 1, version: 3, err: ErrUndoNotAllowed},
		{actor: member, finding: 1, version: 2, err: ErrUndoNotAllowed},
		{actor: member, finding: 1, version: 4, err: ErrNotFound},
		{actor: member, finding: 2, version: 2, err: ErrUndoNotAllowed},
	} {
		_, err := s.UndoVerdict(t.Context(), refused.actor, challenge.ID, refused.finding, refused.version)
		if !errors.Is(err, refused.err) {
			t.Errorf("undoing verdict %d of finding %d got %v, want %v", refused.version, refused.finding, err, refused.err)
		}
	}
	setClock(verdictUndoWindow)
	for range 2 {
		finding, err := s.UndoVerdict(t.Context(), member, challenge.ID, 1, 3)
		if err != nil {
			t.Fatal(err)
		}
		if finding.Status != model.FindingClosed || finding.Overturned || finding.Verdicts[1].UndoneAt == nil {
			t.Errorf("the finding with the undone confirmation is %+v", finding)
		}
	}
	setClock(verdictUndoWindow + time.Second)
	if _, err := s.UndoVerdict(t.Context(), member, challenge.ID, 3, 2); !errors.Is(err, ErrUndoNotAllowed) {
		t.Errorf("undoing a verdict after %s got %v", verdictUndoWindow+time.Second, err)
	}

	if got := eventTypes(eventsAfter(t, s, captain, teamID, before)); !slices.Equal(got, []model.EventType{model.EventVerdictUndone}) {
		t.Errorf("the events are %v, want one undone verdict", got)
	}
	claimed, _, err := s.ClaimWork(t.Context(), captain, challenge.ID, nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(claimed.DeadEnds) != 1 || claimed.DeadEnds[0].Number != 1 {
		t.Errorf("the dead ends are %+v, want the first finding again", claimed.DeadEnds)
	}
	judge(1, 4, model.FindingOpen, nil)
	if findingsOf(t, s, captain, challenge.ID)[0].Overturned {
		t.Error("the finding is overturned by a confirmation that was undone")
	}

	judge(3, 2, model.FindingOpen, nil)
	for _, step := range []struct {
		finding, version, original int64
	}{{finding: 3, version: 3, original: 1}, {finding: 3, version: 4}, {finding: 1, version: 5, original: 3}} {
		verdict := model.Verdict{Finding: step.finding, Status: model.FindingOpen, Note: "Same"}
		if step.original != 0 {
			verdict.Status, verdict.Reason, verdict.DuplicateOf = model.FindingClosed, new(model.ReasonDuplicate), &step.original
		}
		if _, err := s.JudgeFinding(t.Context(), member, challenge.ID, step.version, verdict); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.UndoVerdict(t.Context(), member, challenge.ID, 3, 5); !errors.Is(err, ErrUndoNotAllowed) {
		t.Errorf("an undo that makes two findings duplicates of each other got %v", err)
	}
}

func TestEditAndVerdictKeepBody(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	draft := model.Finding{Title: "Leaks a pointer", Body: "With `%p`"}
	if _, err := s.AddFinding(t.Context(), captain, challenge.ID, draft); err != nil {
		t.Fatal(err)
	}
	edit := model.FindingEdit{Version: 1, Title: new("Leaks the stack")}
	if _, err := s.EditFinding(t.Context(), captain, challenge.ID, 1, edit); err != nil {
		t.Fatal(err)
	}
	verdict := model.Verdict{Finding: 1, Status: model.FindingConfirmed, Note: "Seen"}
	if _, err := s.JudgeFinding(t.Context(), captain, challenge.ID, 2, verdict); err != nil {
		t.Fatal(err)
	}
	if _, err := s.UndoVerdict(t.Context(), captain, challenge.ID, 1, 3); err != nil {
		t.Fatal(err)
	}
	if got := findingsOf(t, s, captain, challenge.ID)[0].Body; got != draft.Body {
		t.Errorf("the body after an edit, a verdict and its undoing is %q", got)
	}
}
