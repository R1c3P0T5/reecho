package httpapi

import (
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// ctftimeStub answers every request with a list of one event, so that no test reaches CTFtime.
type ctftimeStub struct{}

func (ctftimeStub) RoundTrip(*http.Request) (*http.Response, error) {
	const events = `[{"id":7,"title":"Made-up CTF",
		"start":"2999-01-01T00:00:00+00:00","finish":"2999-01-02T00:00:00+00:00"}]`
	return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(events))}, nil
}

func TestCTFtimeEventsNameCompetitionsOfTheTeamAlone(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	const link = `,"ctftime_url":"https://ctftime.org/event/7"}`
	route := s.ids.Replace("GET /teams/{team}/ctftime-events")
	linked := func() *model.LinkedCompetition {
		t.Helper()
		var events []model.ListedCTFtimeEvent
		s.must(t, s.member, route, "", &events)
		if len(events) != 1 {
			t.Fatalf("got %d events, want 1", len(events))
		}
		return events[0].Competition
	}
	other := s.otherIDs.Replace("POST /teams/{team}/competitions")
	s.must(t, s.admin, other, `{"handle":"theirs","name":"Theirs"`+link, nil)
	if got := linked(); got != nil {
		t.Errorf("the event names %+v of another team", got)
	}
	s.must(t, s.member, s.ids.Replace("POST /teams/{team}/competitions"), `{"handle":"ours","name":"Ours"`+link, nil)
	if got := linked(); got == nil || got.Handle != "ours" {
		t.Errorf("the event names %+v, want the competition of the team", got)
	}
}

func TestCTFtimeNeedsSession(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	// The event is refused after the permission check, so nothing reaches CTFtime.
	const route = "GET /ctftime-event?event=none"
	token := s.addClient(t, s.member, s.ids.Replace("{team}"), `{"name":"Laptop"}`)
	for _, test := range []struct {
		by   request
		want int
	}{
		{request{}, http.StatusUnauthorized},
		{request{authorization: token}, http.StatusForbidden},
		{request{cookie: s.member}, http.StatusUnprocessableEntity},
	} {
		if status, answer := s.callAs(t, test.by, route, ""); status != test.want {
			t.Errorf("got %d %s, want %d", status, answer, test.want)
		}
	}
}
