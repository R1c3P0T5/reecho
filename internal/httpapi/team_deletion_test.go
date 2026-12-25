package httpapi

import (
	"net/http"
	"regexp"
	"strings"
	"testing"
)

func TestDeletedTeamIsClosed(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	invite := s.invite(t, s.captain, s.ids.Replace("{team}"), 1)
	restore := s.ids.Replace("POST /teams/{team}/restore")
	if status, _ := s.call(t, s.captain, restore, ""); status != http.StatusNotFound {
		t.Errorf("restore of a team that is not deleted got %d", status)
	}
	s.must(t, s.captain, s.ids.Replace("DELETE /teams/{team}"), "", nil)

	numbers := strings.NewReplacer("{finding}", "999", "{verdict}", "3", "{version}", "1")
	for _, r := range teamRoutes {
		route, body := s.ids.Replace(numbers.Replace(r.route)), s.ids.Replace(r.body)
		if regexp.MustCompile(`{\w+}`).MatchString(route) {
			continue
		}
		for name, member := range map[string]*http.Cookie{"captain": s.captain, "member": s.member} {
			if status, answer := s.call(t, member, route, body); status != http.StatusNotFound {
				t.Errorf("%s: %s of the deleted team got %d %s", r.route, name, status, answer)
			}
		}
		if status, _ := s.callAs(t, request{authorization: s.client}, route, body); status != http.StatusUnauthorized {
			t.Errorf("%s: token of the deleted team got %d", r.route, status)
		}
	}
	if status, _ := s.call(t, s.member, s.ids.Replace(teamStreamRoute), ""); status != http.StatusNotFound {
		t.Errorf("the stream of the deleted team got %d", status)
	}
	lookup := `{"token":"` + invite.Token + `"}`
	if status, _ := s.call(t, s.outsider, "POST /invites/lookup", lookup); status/100 == 2 {
		t.Errorf("an invite to the deleted team got %d", status)
	}
	if status, _ := s.call(t, s.outsider, "POST /invites/accept", lookup); status/100 == 2 {
		t.Errorf("accepting an invite to the deleted team got %d", status)
	}
	mcpCall := request{method: http.MethodPost, path: "/mcp", authorization: s.client}
	if response := send(t, s, mcpCall); response.Code != http.StatusUnauthorized {
		t.Errorf("MCP with a token of the deleted team got %d", response.Code)
	}

	for name, want := range map[*http.Cookie]int{
		s.outsider: http.StatusNotFound, s.admin: http.StatusNotFound, s.member: http.StatusNotFound,
	} {
		if status, _ := s.call(t, name, restore, ""); status != want {
			t.Errorf("restore got %d, want %d", status, want)
		}
	}
	for _, token := range []string{s.client, s.otherTeamClient} {
		if status, _ := s.callAs(t, request{authorization: token}, restore, ""); status/100 != 4 {
			t.Errorf("restore by a token got %d", status)
		}
	}
	for _, someone := range []*http.Cookie{s.member, s.outsider} {
		if _, answer := s.call(t, someone, "GET /teams/deleted", ""); strings.Contains(answer, s.ids.Replace("{team}")) {
			t.Errorf("who was no captain sees %s", answer)
		}
	}
	if _, answer := s.call(t, s.captain, "GET /teams/deleted", ""); !strings.Contains(answer, s.ids.Replace("{team}")) {
		t.Errorf("the captain sees %s", answer)
	}
	s.must(t, s.captain, restore, "", nil)
	for _, route := range []string{"GET /teams/{team}", "GET /competitions/{competition}/board"} {
		if status, answer := s.callAs(t, request{authorization: s.client}, s.ids.Replace(route), ""); status != http.StatusOK {
			t.Errorf("%s by the token after the restore got %d %s", route, status, answer)
		}
	}
	s.must(t, s.outsider, "POST /invites/lookup", lookup, nil)
}
