package httpapi

import (
	"net/http"
	"testing"
)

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
