package httpapi

import (
	"net/http"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const secretFlag = "EOF{s3cret}"

func TestFlagTextConfidentiality(t *testing.T) {
	s := newTeamServer(t)
	flags := s.ids.Replace("/challenges/{challenge}/flags")
	save := `{"text":"` + secretFlag + `"}`
	for _, c := range []struct {
		route, body string
		want        int
	}{
		{"POST " + flags, save, http.StatusCreated},
		{"POST " + flags, save, http.StatusOK},
		{"POST " + flags, `{"text":["` + secretFlag + `"]}`, http.StatusUnprocessableEntity},
		{"POST " + flags, `{"text":"` + secretFlag + `\n1"}`, http.StatusUnprocessableEntity},
		{"POST " + flags, `{"text":"` + secretFlag + `2","based_on":[99]}`, http.StatusUnprocessableEntity},
	} {
		if status, answer := s.call(t, s.member, c.route, c.body); status != c.want || strings.Contains(answer, "s3cret") {
			t.Errorf("%s %s answered %d %s, want %d without the text", c.route, c.body, status, answer, c.want)
		}
	}
	var saved model.Flag
	s.must(t, s.member, "POST "+flags, save, &saved)
	for _, c := range []struct {
		body string
		want int
	}{
		{`{"from":"accepted","to":"unsubmitted"}`, http.StatusConflict},
		{`{"from":"unsubmitted","to":"unsubmitted"}`, http.StatusUnprocessableEntity},
		{`{"from":"unsubmitted","to":"accepted"}`, http.StatusOK},
	} {
		status, answer := s.call(t, s.member, "PUT /flags/"+saved.ID+"/status", c.body)
		if status != c.want || strings.Contains(answer, "s3cret") {
			t.Errorf("a judgment %s answered %d %s, want %d without the text", c.body, status, answer, c.want)
		}
	}
	for _, r := range teamRoutes {
		if !strings.HasPrefix(r.route, "GET ") || strings.HasSuffix(r.route, "/flags") {
			continue
		}
		if status, answer := s.call(t, s.captain, s.ids.Replace(r.route), ""); status != http.StatusOK || strings.Contains(answer, "s3cret") {
			t.Errorf("%s answered %d %s, want no flag text", r.route, status, answer)
		}
	}
	response := send(t, s, request{method: http.MethodGet, path: "/api/v1" + flags, cookie: s.member})
	if !strings.Contains(response.Body.String(), secretFlag) || response.Header().Get("Cache-Control") != "no-store" {
		t.Errorf("the list of flags answered %s with the headers %v", response.Body, response.Header())
	}
}
