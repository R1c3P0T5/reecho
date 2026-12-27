package ctftime_test

import (
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/ctftime"
)

type answer struct {
	status int
	body   string
}

func (a answer) RoundTrip(*http.Request) (*http.Response, error) {
	return &http.Response{
		StatusCode: a.status,
		Header:     http.Header{"Location": []string{"https://elsewhere.example/"}},
		Body:       io.NopCloser(strings.NewReader(a.body)),
	}, nil
}

func read(t *testing.T, transport http.RoundTripper) (ctftime.Event, error) {
	t.Helper()
	events := &ctftime.Events{HTTP: &http.Client{Transport: transport}}
	return events.Event(t.Context(), 7)
}

func TestFailuresAreToldApart(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		answer answer
		want   error
	}{
		{answer{http.StatusNotFound, "<html>"}, ctftime.ErrNotFound},
		{answer{http.StatusForbidden, ""}, ctftime.ErrUnreachable},
		{answer{http.StatusBadGateway, ""}, ctftime.ErrUnreachable},
		{answer{http.StatusFound, ""}, ctftime.ErrUnreadable},
		{answer{http.StatusOK, "<html>"}, ctftime.ErrUnreadable},
		{answer{http.StatusOK, `{"id":8,"title":"Another event"}`}, ctftime.ErrUnreadable},
	} {
		if _, err := read(t, test.answer); !errors.Is(err, test.want) {
			t.Errorf("HTTP %d %q gave %v, want %v", test.answer.status, test.answer.body, err, test.want)
		}
	}
}

func TestOneUnusableFieldLeavesTheOthers(t *testing.T) {
	t.Parallel()
	event, err := read(t, answer{http.StatusOK, `{"id":7,"title":"Made-up CTF","weight":"heavy","url":null}`})
	if err != nil || event.Title != "Made-up CTF" || event.Weight != nil || event.Website != "" {
		t.Errorf("got %+v and %v, want the title alone", event, err)
	}
}

type counted struct {
	answer
	requests *int
}

func (c counted) RoundTrip(request *http.Request) (*http.Response, error) {
	*c.requests++
	return c.answer.RoundTrip(request)
}

func TestListSkipsBadEventsAndIsKept(t *testing.T) {
	t.Parallel()
	requests := 0
	body := `["?",{"title":"No number"},{"id":7,"title":"Made-up CTF"}]`
	events := &ctftime.Events{HTTP: &http.Client{Transport: counted{answer{http.StatusOK, body}, &requests}}}
	for range 2 {
		listed, err := events.Upcoming(t.Context())
		if err != nil || len(listed) != 1 || listed[0].Number != 7 {
			t.Fatalf("got %+v and %v, want event 7 alone", listed, err)
		}
	}
	if requests != 1 {
		t.Errorf("CTFtime was asked %d times, want once", requests)
	}
}
