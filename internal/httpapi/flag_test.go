package httpapi

import (
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const secretFlag = "EOF{s3cret}"

func TestFlagTextConfidentiality(t *testing.T) {
	t.Parallel()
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

func TestToolFlagTextConfidentiality(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	for _, arguments := range []string{
		`"text":"` + secretFlag + `"`,
		`"text":"` + secretFlag + `"`,
		`"text":["` + secretFlag + `"]`,
		`"text":"EOF{1}","` + secretFlag + `":1`,
		`"text":"` + secretFlag + `\n1"`,
	} {
		answer, _ := callTool(t, client, "save_flag", s.ids.Replace(`{"challenge":"{challenge}",`+arguments+`}`))
		if strings.Contains(answer, "s3cret") {
			t.Errorf("save_flag with %s shows the text in %s", arguments, answer)
		}
	}
	for _, c := range toolCalls {
		if c.writes || c.tool == "get_flags" {
			continue
		}
		if answer := mustCallTool(t, client, c.tool, s.ids.Replace(c.arguments)); strings.Contains(answer, "s3cret") {
			t.Errorf("%s shows the text in %s", c.tool, answer)
		}
	}
	if answer := mustCallTool(t, client, "get_flags", s.ids.Replace(`{"challenge":"{challenge}"}`)); !strings.Contains(answer, secretFlag) {
		t.Errorf("get_flags answered %s", answer)
	}
}

func TestFlagsInPages(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	save := func(number int) {
		t.Helper()
		s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/flags"),
			fmt.Sprintf(`{"text":"%d %s"}`, number, strings.Repeat("旗", 990)), nil)
	}
	const saved = 60
	for number := range saved {
		save(number)
	}
	client := connect(t, s, s.client)
	type flagPage struct {
		Flags        []struct{ Text struct{ Untrusted string } }
		OmittedFlags struct{ Count int } `json:"omitted_flags"`
	}
	var read []string
	before := ""
	for range saved {
		page, size := readResult[flagPage](t, client, "get_flags", s.ids.Replace(`{"challenge":"{challenge}"`+before+`}`))
		if size > 25000 {
			t.Errorf("a page has %d bytes", size)
		}
		for _, f := range slices.Backward(page.Flags) {
			read = append(read, strings.Fields(f.Text.Untrusted)[0])
		}
		if page.OmittedFlags.Count == 0 {
			break
		}
		before = fmt.Sprintf(`,"flags_before":%d`, page.OmittedFlags.Count)
		// A new flag moves none of the older ones to another page.
		save(saved + len(read))
	}
	var want []string
	for number := range saved {
		want = append(want, strconv.Itoa(saved-1-number))
	}
	// The server has one flag from the start.
	if want = append(want, "EOF{first}"); !slices.Equal(read, want) {
		t.Errorf("the pages have the flags %q, want %q", read, want)
	}
	if page, _ := readResult[flagPage](t, client, "get_flags", s.ids.Replace(`{"challenge":"{challenge}","flags_before":-1}`)); len(page.Flags) != 0 {
		t.Errorf("a negative flags_before got %d flags", len(page.Flags))
	}
	challenge, _ := readResult[struct {
		Flags        []any
		OmittedFlags struct{ Count int } `json:"omitted_flags"`
	}](t, client, "get_challenge", s.ids.Replace(`{"challenge":"{challenge}"}`))
	if omitted := challenge.OmittedFlags.Count; omitted == 0 || omitted+len(challenge.Flags) <= saved {
		t.Errorf("get_challenge shows %d flags and leaves out %d", len(challenge.Flags), omitted)
	}
}

func TestToolFlagPremiseOverturned(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	findings := s.ids.Replace("/challenges/{challenge}/findings/1/verdicts")
	s.must(t, s.member, "POST "+s.ids.Replace("/challenges/{challenge}/flags"), `{"text":"EOF{leak}","based_on":[1]}`, nil)
	s.must(t, s.member, "POST "+findings, `{"version":1,"status":"confirmed","note":"Seen"}`, nil)
	s.must(t, s.member, "POST "+findings, `{"version":2,"status":"open","note":"Not seen"}`, nil)
	client := connect(t, s, s.client)
	for _, tool := range []string{"get_flags", "get_challenge"} {
		answer := mustCallTool(t, client, tool, s.ids.Replace(`{"challenge":"{challenge}"}`))
		if strings.Count(answer, `"premise_overturned":true`) != 1 {
			t.Errorf("%s does not mark the flag in %s", tool, answer)
		}
	}
}

func TestSaveFlagToolIdempotency(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	arguments := s.ids.Replace(`{"challenge":"{challenge}","idempotency_key":"key","text":"%s"}`)
	mustCallTool(t, client, "save_flag", fmt.Sprintf(arguments, "EOF{a}"))
	if answer, _ := callTool(t, client, "save_flag", fmt.Sprintf(arguments, "EOF{b}")); !strings.HasPrefix(answer, "idempotency_key_reused") {
		t.Errorf("save_flag with the key of another flag got %s", answer)
	}
}
