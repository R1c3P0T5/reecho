package httpapi

import (
	"bytes"
	"image"
	"image/png"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// ctftimeStub answers with one event and its logo, so that no test reaches CTFtime.
type ctftimeStub struct{}

func (ctftimeStub) RoundTrip(r *http.Request) (*http.Response, error) {
	const event = `{"id":7,"title":"Made-up CTF","logo":"https://ctftime.org//media/events/made-up.png",
		"start":"2999-01-01T00:00:00+00:00","finish":"2999-01-02T00:00:00+00:00"}`
	answer := "[" + event + "]"
	switch r.URL.Path {
	case "/api/v1/events/7/":
		answer = event
	case "//media/events/made-up.png":
		var picture bytes.Buffer
		if err := png.Encode(&picture, image.NewGray(image.Rect(0, 0, 8, 8))); err != nil {
			return nil, err
		}
		answer = picture.String()
	}
	return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(answer))}, nil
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
