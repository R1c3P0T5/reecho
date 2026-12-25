package httpapi

import (
	"net/http"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// sessionsOf returns the IDs of the sessions, the one of the request first.
func (s teamServer) sessionsOf(t *testing.T, by *http.Cookie) []string {
	t.Helper()
	var sessions []model.Session
	s.must(t, by, "GET /me/sessions", "", &sessions)
	ids := []string{}
	for _, session := range sessions {
		ids = append(ids, session.ID)
	}
	return ids
}

func TestSessionsAreOfTheirUserOnly(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	const memberLogin = `{"name":"member","password":"correct horse"}`
	second, third := logIn(t, s, memberLogin), logIn(t, s, memberLogin)
	own := s.sessionsOf(t, s.member)
	if len(own) != 3 {
		t.Fatalf("the member with 3 logins sees %v", own)
	}
	// The captain shares a team with the member, and the admin runs the server.
	for name, cookie := range map[string]*http.Cookie{"captain": s.captain, "admin": s.admin, "outsider": s.outsider} {
		if theirs := s.sessionsOf(t, cookie); len(theirs) != 1 {
			t.Errorf("the %s with 1 login sees %v", name, theirs)
		}
		if status, answer := s.call(t, cookie, "DELETE /me/sessions/"+own[1], ""); status != http.StatusNotFound {
			t.Errorf("the %s ending a session of the member got %d %s", name, status, answer)
		}
		s.must(t, cookie, "DELETE /me/sessions", "", nil)
	}
	for _, route := range []string{"GET /me/sessions", "DELETE /me/sessions/" + own[1], "DELETE /me/sessions"} {
		if status, answer := s.callAs(t, request{authorization: s.client}, route, ""); status != http.StatusForbidden {
			t.Errorf("the client of the captain got %d %s for %s", status, answer, route)
		}
	}
	if left := s.sessionsOf(t, s.member); len(left) != 3 {
		t.Errorf("others left the member with %v", left)
	}

	s.must(t, s.member, "DELETE /me/sessions/"+s.sessionsOf(t, second)[0], "", nil)
	if status, _ := s.call(t, second, "GET /me", ""); status != http.StatusUnauthorized {
		t.Errorf("the ended session got %d", status)
	}
	s.must(t, s.member, "DELETE /me/sessions", "", nil)
	if status, _ := s.call(t, third, "GET /me", ""); status != http.StatusUnauthorized {
		t.Errorf("another session got %d after the others were ended", status)
	}
	if left := s.sessionsOf(t, s.member); len(left) != 1 || left[0] != own[0] {
		t.Errorf("the member keeps %v, want %s", left, own[0])
	}

	var log struct{ Events []model.SystemEvent }
	s.must(t, s.admin, "GET /system/log", "", &log)
	ended := 0
	for _, event := range log.Events {
		if event.Type == model.EventSessionEnded && event.Subject != nil && event.Subject.Name == "member" {
			ended++
		}
	}
	if ended != 2 {
		t.Errorf("the log has %d ended sessions, want 2", ended)
	}
}
