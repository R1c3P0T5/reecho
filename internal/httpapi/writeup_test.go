package httpapi

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestWriteupTextConfidentiality(t *testing.T) {
	t.Parallel()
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
		// The flags hold the same text for their own reason, and the archive holds the writeups.
		if strings.HasSuffix(route, "/flags") || strings.HasSuffix(route, "/writeups/archive") {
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
	t.Parallel()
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

func TestEditedByMemberCountsEveryVersion(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	writeup := s.ids.Replace("PUT /challenges/{challenge}/writeup")
	board := s.ids.Replace("GET /competitions/{competition}/board")
	want := func(when string, version int64, editedByMember bool) {
		t.Helper()
		var shown model.Board
		s.must(t, s.member, board, "", &shown)
		got := shown.Challenges[0].Writeup
		if got == nil || got.Version != version || got.EditedByMember != editedByMember {
			t.Errorf("%s the board shows %+v, want version %d and edited_by_member %t", when, got, version, editedByMember)
		}
	}
	byClient := func(body string) {
		t.Helper()
		if status, answer := s.callAs(t, request{authorization: s.client}, writeup, body); status != http.StatusOK {
			t.Fatalf("the client got %d %s", status, answer)
		}
	}

	// The other team has a writeup that a member wrote.
	byClient(`{"version":0,"text":"Draft"}`)
	want("after a client", 1, false)
	s.must(t, s.member, writeup, `{"version":1,"text":"Reworked"}`, nil)
	want("after a member", 2, true)
	byClient(`{"version":2,"text":"Reworked again"}`)
	want("after a client again", 3, true)
}

func TestWriteupsDueKeepToTheirUser(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	solve := func(by *http.Cookie, challenge string) {
		t.Helper()
		s.must(t, by, "PUT /challenges/"+challenge+"/state", `{"from":"doing","to":"solved"}`, nil)
	}
	list := func(by *http.Cookie) string {
		t.Helper()
		status, answer := s.call(t, by, "GET /me/writeups-due", "")
		if status != http.StatusOK {
			t.Fatalf("the list answered %d %s", status, answer)
		}
		return answer
	}
	ours, theirs := s.ids.Replace("{challenge}"), s.otherIDs.Replace("{challenge}")
	solve(s.member, ours)
	// The administrator, who holds the only claim there, has a writeup of it already.
	var other model.Challenge
	s.must(t, s.admin, "POST /competitions/"+s.otherIDs.Replace("{competition}")+"/challenges", `{"name":"Others web"}`, &other)
	s.must(t, s.admin, "POST /challenges/"+other.ID+"/claims", "", nil)
	solve(s.admin, other.ID)
	s.must(t, s.admin, "PUT /challenges/"+theirs+"/state", `{"from":"review","to":"solved"}`, nil)

	if answer := list(s.member); !strings.Contains(answer, ours) || strings.Contains(answer, "Others") {
		t.Errorf("the member reads %s", answer)
	}
	if answer := list(s.admin); !strings.Contains(answer, other.ID) || strings.Contains(answer, ours) {
		t.Errorf("the captain of the other team reads %s", answer)
	}
	for name, cookie := range map[string]*http.Cookie{"teammate": s.teammate, "captain": s.captain, "outsider": s.outsider} {
		if answer := list(cookie); strings.TrimSpace(answer) != "[]" {
			t.Errorf("the %s reads %s", name, answer)
		}
	}
	if status, _ := s.call(t, nil, "GET /me/writeups-due", ""); status != http.StatusUnauthorized {
		t.Errorf("without a session got %d", status)
	}
}
