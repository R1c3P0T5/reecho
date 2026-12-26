package httpapi

import (
	"net/http"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestWriteupCompletionFollowsVersions(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	writeup := s.ids.Replace("/challenges/{challenge}/writeup")
	complete := func(version string) (int, string) {
		t.Helper()
		return s.call(t, s.member, "PUT "+writeup+"/completion", `{"version":`+version+`}`)
	}
	want := func(when string, isComplete bool) {
		t.Helper()
		var shown model.Writeup
		s.must(t, s.member, "GET "+writeup, "", &shown)
		if (shown.Completed != nil) != isComplete {
			t.Errorf("%s the writeup is marked %+v, want complete %t", when, shown.Completed, isComplete)
		}
	}

	s.must(t, s.member, "PUT "+writeup, `{"version":0,"text":"Draft"}`, nil)
	s.must(t, s.member, "PUT "+writeup, `{"version":1,"text":"Reworked"}`, nil)
	if status, answer := complete("1"); status != http.StatusConflict || !strings.Contains(answer, "version_conflict") {
		t.Errorf("an outdated mark answered %d %s", status, answer)
	}
	want("after an outdated mark", false)
	for range 2 {
		if status, answer := complete("2"); status != http.StatusOK {
			t.Fatalf("a mark answered %d %s", status, answer)
		}
	}
	s.must(t, s.member, "PUT "+writeup, `{"version":2,"text":"Typo fixed"}`, nil)
	want("after a member", true)
	if status, answer := s.callAs(t, request{authorization: s.client}, "PUT "+writeup, `{"version":3,"text":"Rewritten"}`); status != http.StatusOK {
		t.Fatalf("the client got %d %s", status, answer)
	}
	want("after a client", false)
	for range 2 {
		s.must(t, s.member, "DELETE "+writeup+"/completion", "", nil)
	}

	var page model.EventPage
	s.must(t, s.member, s.ids.Replace("GET /challenges/{challenge}/events"), "", &page)
	counts := map[model.EventType]int{}
	for _, event := range page.Events {
		counts[event.Type]++
	}
	if counts[model.EventWriteupCompleted] != 1 || counts[model.EventWriteupReopened] != 1 {
		t.Errorf("%d marks and %d reopens are recorded, want one of each",
			counts[model.EventWriteupCompleted], counts[model.EventWriteupReopened])
	}
}
