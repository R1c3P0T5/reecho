package httpapi

import (
	"net/http"
	"strings"
	"testing"
)

func TestWriteupTextConfidentiality(t *testing.T) {
	s := newTeamServer(t)
	writeup := s.ids.Replace("/challenges/{challenge}/writeup")
	text := `"The flag is ` + secretFlag + `."`
	s.must(t, s.member, "PUT "+writeup, `{"version":0,"text":`+text+`}`, nil)
	for _, c := range []struct {
		body string
		want int
	}{
		{`{"version":0,"text":"` + secretFlag + ` again"}`, http.StatusConflict},
		{`{"version":1,"text":[` + text + `]}`, http.StatusUnprocessableEntity},
		{`{"version":"` + secretFlag + `","text":"x"}`, http.StatusUnprocessableEntity},
		{`{"version":1,"text":"x",` + text + `:1}`, http.StatusUnprocessableEntity},
	} {
		if status, answer := s.call(t, s.member, "PUT "+writeup, c.body); status != c.want || strings.Contains(answer, "s3cret") {
			t.Errorf("%s answered %d %s, want %d without the text", c.body, status, answer, c.want)
		}
	}
	for _, r := range teamRoutes {
		route := s.ids.Replace(r.route)
		if !strings.HasPrefix(route, "GET ") || route == "GET "+writeup {
			continue
		}
		// The flags hold the same text for their own reason.
		if strings.HasSuffix(route, "/flags") {
			continue
		}
		if status, answer := s.call(t, s.captain, route, ""); status != http.StatusOK || strings.Contains(answer, "s3cret") {
			t.Errorf("%s answered %d %s, want no text of the writeup", r.route, status, answer)
		}
	}
	response := send(t, s, request{method: http.MethodGet, path: "/api/v1" + writeup, cookie: s.member})
	if !strings.Contains(response.Body.String(), secretFlag) || response.Header().Get("Cache-Control") != "no-store" {
		t.Errorf("the writeup answered %s with the headers %v", response.Body, response.Header())
	}
}
