package httpapi

import (
	"net/http"
	"regexp"
	"strings"
	"testing"
)

func TestDeletedCompetitionIsClosed(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	bound := s.addClient(t, s.captain, s.ids.Replace("{team}"),
		s.ids.Replace(`{"name":"bound","competition":"{competition}"}`))
	remove := s.ids.Replace("DELETE /competitions/{competition}")
	restore := s.ids.Replace("POST /competitions/{competition}/restore")
	board := s.ids.Replace("GET /competitions/{competition}/board")
	if status, _ := s.call(t, s.member, remove, ""); status != http.StatusForbidden {
		t.Errorf("delete by a member got %d", status)
	}
	if status, _ := s.call(t, s.captain, restore, ""); status != http.StatusNotFound {
		t.Errorf("restore of a competition that is not deleted got %d", status)
	}
	s.must(t, s.captain, remove, "", nil)

	numbers := strings.NewReplacer("{finding}", "999", "{verdict}", "3", "{version}", "1")
	ofCompetition := regexp.MustCompile(`{(competition|challenge|claim|flag|attachment|announcement)}`)
	for _, r := range teamRoutes {
		if !ofCompetition.MatchString(r.route) {
			continue
		}
		route, body := s.ids.Replace(numbers.Replace(r.route)), s.ids.Replace(r.body)
		for name, member := range map[string]*http.Cookie{"captain": s.captain, "member": s.member} {
			if status, answer := s.call(t, member, route, body); status != http.StatusNotFound {
				t.Errorf("%s: %s after the deletion got %d %s", r.route, name, status, answer)
			}
		}
		for _, token := range []string{s.client, bound} {
			if status, _ := s.callAs(t, request{authorization: token}, route, body); status/100 != 4 {
				t.Errorf("%s: token after the deletion got %d", r.route, status)
			}
		}
	}
	for _, route := range []string{"GET /teams/{team}/claims", "GET /teams/{team}/competitions", "GET /teams/{team}/events", "GET /teams/{team}/events?challenge={challenge}"} {
		_, answer := s.call(t, s.member, s.ids.Replace(route), "")
		if strings.Contains(answer, s.ids.Replace("{challenge}")) {
			t.Errorf("%s still names a challenge: %s", route, answer)
		}
	}

	for name, want := range map[*http.Cookie]int{
		s.member: http.StatusForbidden, s.outsider: http.StatusNotFound, s.admin: http.StatusNotFound,
	} {
		if status, _ := s.call(t, name, restore, ""); status != want {
			t.Errorf("restore got %d, want %d", status, want)
		}
		list := s.ids.Replace("GET /teams/{team}/deleted-competitions")
		if status, _ := s.call(t, name, list, ""); status != want {
			t.Errorf("the deleted list got %d, want %d", status, want)
		}
	}
	for _, token := range []string{s.client, bound, s.otherTeamClient} {
		if status, _ := s.callAs(t, request{authorization: token}, restore, ""); status/100 != 4 {
			t.Errorf("restore by a token got %d", status)
		}
	}
	s.must(t, s.captain, restore, "", nil)
	if status, answer := s.callAs(t, request{authorization: bound}, board, ""); status != http.StatusOK {
		t.Errorf("the bound token after the restore got %d %s", status, answer)
	}
}
