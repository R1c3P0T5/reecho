package httpapi

import (
	"fmt"
	"net/http"
	"strconv"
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

	client := connect(t, s, s.client)
	for _, arguments := range []string{
		`"version":1,"text":[` + text + `]`,
		`"version":"` + secretFlag + `","text":"x"`,
		`"version":1,"text":"x",` + text + `:1`,
	} {
		answer, refused := callTool(t, client, "update_writeup", s.ids.Replace(`{"challenge":"{challenge}",`+arguments+`}`))
		if !refused || strings.Contains(answer, "s3cret") {
			t.Errorf("update_writeup with %s answered %s", arguments, answer)
		}
	}
	for _, tool := range []string{"get_challenge", "get_updates"} {
		arguments := s.ids.Replace(`{"challenge":"{challenge}"}`)
		if tool == "get_updates" {
			arguments = `{"since":0}`
		}
		if answer := mustCallTool(t, client, tool, arguments); strings.Contains(answer, "s3cret") {
			t.Errorf("%s shows the text in %s", tool, answer)
		}
	}
}

func TestLongWriteupInPages(t *testing.T) {
	s := newTeamServer(t)
	writeup := s.ids.Replace("/challenges/{challenge}/writeup")
	// The most bytes of a writeup: a cut can fall inside a character of three, and quotes and line breaks double.
	long := strings.Repeat("旗\"\n\"\n\"\n", 7281) + "ends"
	s.must(t, s.member, "PUT "+writeup, `{"version":0,"text":`+strconv.Quote(long)+`}`, nil)

	client := connect(t, s, s.client)
	type page struct {
		Version int64
		Text    struct {
			Untrusted    string
			FullLength   int    `json:"full_length"`
			FullTextHint string `json:"full_text_hint"`
		}
	}
	var read strings.Builder
	arguments := s.ids.Replace(`{"challenge":"{challenge}"}`)
	for range 10 {
		result, size := readResult[page](t, client, "get_writeup", arguments)
		if size > 25000 {
			t.Errorf("a page has %d bytes", size)
		}
		read.WriteString(result.Text.Untrusted)
		if result.Text.FullTextHint == "" {
			break
		}
		var position int
		if _, err := fmt.Sscanf(result.Text.FullTextHint, "call get_writeup with text_from %d", &position); err != nil {
			t.Fatal(err)
		}
		arguments = s.ids.Replace(`{"challenge":"{challenge}","text_from":` + strconv.Itoa(position) + `}`)
	}
	if read.String() != long {
		t.Errorf("the pages have %d of %d bytes", read.Len(), len(long))
	}

	stale := s.ids.Replace(`{"challenge":"{challenge}","version":0,"text":"Mine"}`)
	answer, _ := callTool(t, client, "update_writeup", stale)
	if !strings.HasPrefix(answer, "version_conflict") || !strings.Contains(answer, `"version":1,`) || len(answer) > 26000 {
		t.Errorf("a stale update_writeup answered %d bytes, %.200s", len(answer), answer)
	}
}
