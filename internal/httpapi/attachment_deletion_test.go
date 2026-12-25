package httpapi

import (
	"net/http"
	"strings"
	"testing"
)

func TestDeletedFileIsClosed(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	remove := s.ids.Replace("DELETE /attachments/{attachment}")
	restore := s.ids.Replace("POST /attachments/{attachment}/restore")
	purge := s.ids.Replace("POST /attachments/{attachment}/purge")
	s.must(t, s.member, remove, "", nil)

	for _, route := range []string{"/attachments/{attachment}/versions/1", "/attachments/{attachment}/versions/1/image"} {
		path := "GET " + s.ids.Replace(route)
		if status, _ := s.call(t, s.member, path, ""); status != http.StatusNotFound {
			t.Errorf("%s after the deletion got %d", route, status)
		}
		if status, _ := s.callAs(t, request{authorization: s.client}, path, ""); status != http.StatusNotFound {
			t.Errorf("%s by a token after the deletion got %d", route, status)
		}
	}
	client := connect(t, s, s.client)
	for _, tool := range []string{"get_challenge", "list_attachments"} {
		answer := mustCallTool(t, client, tool, s.ids.Replace(`{"challenge":"{challenge}"}`))
		if strings.Contains(answer, "shot.png") {
			t.Errorf("%s lists the deleted file: %s", tool, answer)
		}
	}

	for _, route := range []string{restore, purge} {
		for name, want := range map[*http.Cookie]int{
			s.teammate: http.StatusForbidden, s.outsider: http.StatusNotFound, s.admin: http.StatusNotFound,
		} {
			if status, _ := s.call(t, name, route, ""); status != want {
				t.Errorf("%s got %d, want %d", route, status, want)
			}
		}
		for _, token := range []string{s.client, s.otherTeamClient} {
			if status, _ := s.callAs(t, request{authorization: token}, route, ""); status/100 != 4 {
				t.Errorf("%s by a token got %d", route, status)
			}
		}
	}
	s.must(t, s.member, restore, "", nil)
	s.must(t, s.member, remove, "", nil)
	s.must(t, s.member, purge, "", nil)
	if status, _ := s.call(t, s.member, restore, ""); status != http.StatusNotFound {
		t.Errorf("restore after the purge got %d", status)
	}
}
