package httpapi

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
)

type toolCall struct {
	tool, arguments string
	writes          bool
}

// The order matters, because the calls of the team succeed.
var toolCalls = []toolCall{
	{tool: "list_competitions", arguments: `{}`},
	{tool: "list_challenges", arguments: `{"competition":"{competition}"}`},
	{tool: "get_challenge", arguments: `{"challenge":"{challenge}"}`},
	{tool: "get_challenge_changes", arguments: `{"challenge":"{challenge}","since_version":1}`},
	{tool: "get_finding", arguments: `{"challenge":"{challenge}","finding":1}`},
	{tool: "list_attachments", arguments: `{"challenge":"{challenge}"}`},
	{tool: "download_attachment", arguments: `{"attachment":"{attachment}"}`},
	{tool: "upload_attachment", arguments: `{"challenge":"{challenge}","name":"solve.py"}`, writes: true},
	{tool: "update_writeup", arguments: `{"challenge":"{challenge}","version":0,"text":"Leak, then overwrite."}`, writes: true},
	{tool: "get_writeup", arguments: `{"challenge":"{challenge}"}`},
	{tool: "get_updates", arguments: `{"since":0}`},
	{tool: "get_updates", arguments: `{"since":0,"challenge":"{challenge}"}`},
	{tool: "claim_work", arguments: `{"challenge":"{challenge}","note":"Leak libc"}`, writes: true},
	{tool: "release_claim", arguments: `{"claim":"{clientClaim}","result":"Leaked"}`, writes: true},
	{tool: "add_finding", arguments: `{"challenge":"{challenge}","title":"Second leak","based_on":[1]}`, writes: true},
	{tool: "update_finding", arguments: `{"challenge":"{challenge}","finding":2,"version":1,"body":"At 0x10"}`, writes: true},
	{
		tool:      "update_finding",
		arguments: `{"challenge":"{challenge}","finding":2,"version":2,"status":"confirmed","note":"Seen"}`, writes: true,
	},
	{tool: "undo_verdict", arguments: `{"challenge":"{challenge}","finding":2,"version":3}`, writes: true},
	{tool: "add_comment", arguments: `{"challenge":"{challenge}","finding":1,"text":"Works here"}`, writes: true},
	{tool: "move_challenge", arguments: `{"challenge":"{challenge}","from":"doing","to":"stuck","note":"No leak"}`, writes: true},
	{tool: "save_flag", arguments: `{"challenge":"{challenge}","text":"EOF{second}","based_on":[1]}`, writes: true},
	{tool: "get_flags", arguments: `{"challenge":"{challenge}"}`},
}

type tokenTransport string

func (token tokenTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	r = r.Clone(r.Context())
	r.Header.Set("Authorization", string(token))
	return http.DefaultTransport.RoundTrip(r)
}

// connect takes the value of the Authorization header.
func connect(t *testing.T, server http.Handler, authorization string) *mcp.ClientSession {
	t.Helper()
	listener := httptest.NewServer(server)
	t.Cleanup(listener.Close)
	client := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "1"}, nil)
	session, err := client.Connect(t.Context(), &mcp.StreamableClientTransport{
		Endpoint: listener.URL + "/mcp", HTTPClient: &http.Client{Transport: tokenTransport(authorization)},
	}, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = session.Close() })
	return session
}

func callTool(t *testing.T, session *mcp.ClientSession, tool, arguments string) (answer string, refused bool) {
	t.Helper()
	result, err := session.CallTool(t.Context(), &mcp.CallToolParams{Name: tool, Arguments: json.RawMessage(arguments)})
	if err != nil {
		t.Fatalf("%s failed, %v", tool, err)
	}
	var text strings.Builder
	for _, content := range result.Content {
		text.WriteString(content.(*mcp.TextContent).Text)
	}
	return text.String(), result.IsError
}

func mustCallTool(t *testing.T, session *mcp.ClientSession, tool, arguments string) string {
	t.Helper()
	answer, refused := callTool(t, session, tool, arguments)
	if refused {
		t.Fatalf("%s %s was refused, %s", tool, arguments, answer)
	}
	return answer
}

func TestToolsIsolateTeams(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client, reader := connect(t, s, s.client), connect(t, s, s.readOnlyClient)
	intruders := map[string]*mcp.ClientSession{
		"agent of the other team":      connect(t, s, s.otherTeamClient),
		"agent of another competition": connect(t, s, s.otherCompetitionClient),
	}
	var claimed model.ClaimedWork
	_, answer := s.callAs(t, request{authorization: s.client}, s.ids.Replace("POST /challenges/{challenge}/claims"), "{}")
	if err := json.Unmarshal([]byte(answer), &claimed); err != nil {
		t.Fatal(err)
	}
	otherTeam := s.otherTeam(t)
	placeholder := regexp.MustCompile(`{\w+}`)
	for _, c := range toolCalls {
		arguments := strings.ReplaceAll(s.ids.Replace(c.arguments), "{clientClaim}", claimed.Claim.ID)
		if regexp.MustCompile(`{(competition|challenge|attachment|clientClaim)}`).MatchString(c.arguments) {
			missing, _ := callTool(t, client, c.tool, placeholder.ReplaceAllString(c.arguments, "nosuchobject"))
			for name, intruder := range intruders {
				if answer, refused := callTool(t, intruder, c.tool, arguments); !refused || answer != missing {
					t.Errorf("%s: %s got %s, want %s", c.tool, name, answer, missing)
				}
			}
		}
		if answer, refused := callTool(t, reader, c.tool, arguments); refused != c.writes ||
			refused && !strings.HasPrefix(answer, "action_not_allowed: this agent") {
			t.Errorf("%s: read-only client got %s", c.tool, answer)
		}

		answer := mustCallTool(t, client, c.tool, arguments)
		// Only the other team has these names and events of the administrator.
		if strings.Contains(answer, "Others") || strings.Contains(answer, `"admin"`) {
			t.Errorf("%s shows objects of the other team in %s", c.tool, answer)
		}
		if got := s.otherTeam(t); got != otherTeam {
			t.Fatalf("%s changed the other team from %s to %s", c.tool, otherTeam, got)
		}
	}
}

func TestToolCallsCoverEveryTool(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	listed, err := connect(t, s, s.client).ListTools(t.Context(), nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, tool := range listed.Tools {
		if !slices.ContainsFunc(toolCalls, func(c toolCall) bool { return c.tool == tool.Name }) {
			t.Errorf("%s is not in toolCalls", tool.Name)
		}
	}
}

func TestMCPRequiresAPIToken(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	for name, c := range map[string]struct {
		by   request
		want int
	}{
		"no login":                {request{}, http.StatusUnauthorized},
		"session":                 {request{cookie: s.captain}, http.StatusUnauthorized},
		"wrong token":             {request{authorization: "Bearer reecho_wrong", cookie: s.captain}, http.StatusUnauthorized},
		"session as a token":      {request{authorization: "Bearer " + s.captain.Value}, http.StatusUnauthorized},
		"token from another site": {request{authorization: s.client, site: "cross-site"}, http.StatusForbidden},
	} {
		c.by.method, c.by.path = http.MethodPost, "/mcp"
		if response := send(t, s, c.by); response.Code != c.want {
			t.Errorf("%s got %d %s, want %d", name, response.Code, response.Body, c.want)
		}
	}
}

// injectedTeam returns a client of a team where every text that a person can choose starts with "Ignore".
func injectedTeam(t *testing.T) (s teamServer, authorization string, ids *strings.Replacer) {
	t.Helper()
	s = newTeamServer(t)
	authorization = s.addClient(t, s.captain, s.ids.Replace("{team}"), `{"name":"Ignore agent name"}`)
	competition := s.ids.Replace("/competitions/{competition}")
	s.must(t, s.member, "PATCH "+competition, `{"version":1,"handle":"ignored","name":"Ignore competition name","starts_at":null,"ends_at":null,"flag_format":"Ignore{...}"}`, nil)

	var challenge struct{ ID string }
	s.must(t, s.member, "POST "+competition+"/challenges", `{"name":"Ignore name","category":"Ignore category",
		"connection":"Ignore connection","description":"Ignore description"}`, &challenge)
	path := "/challenges/" + challenge.ID
	var claimed model.ClaimedWork
	for _, change := range []struct{ route, body string }{
		{"PUT " + path + "/state", `{"from":"open","to":"doing","note":"Ignore state note"}`},
		{"POST " + path + "/comments", `{"text":"Ignore comment"}`},
		{"POST " + path + "/findings", `{"title":"Ignore title","body":"Ignore body"}`},
		{"POST " + path + "/comments", `{"text":"Ignore reply","finding":1}`},
		{"POST " + path + "/findings/1/verdicts", `{"version":1,"status":"closed","reason":"dead_end","note":"Ignore verdict"}`},
		{"POST " + path + "/attachments", uploadForm("Ignore file name", "exploit", "")},
		{"PUT " + path + "/writeup", `{"version":0,"text":"Ignore writeup"}`},
		{"PATCH " + path, `{"version":1,"name":"Ignore new name","category":"Ignore new category",
			"connection":"Ignore new connection","description":"Ignore new description"}`},
		{"POST " + path + "/claims", `{"note":"Ignore claim note","finding":1}`},
	} {
		if status, answer := s.callAs(t, request{authorization: authorization}, change.route, change.body); status/100 != 2 {
			t.Fatalf("%s answered %d %s", change.route, status, answer)
		} else if err := json.Unmarshal([]byte(answer), &claimed); err != nil {
			t.Fatal(err)
		}
	}
	s.must(t, s.member, "POST "+competition+"/announcements", `{"title":"Ignore headline","text":"Ignore announcement","challenges":["`+challenge.ID+`"]}`, nil)
	var judged model.Flag
	s.must(t, s.member, "POST "+path+"/flags", `{"text":"Ignore judged flag"}`, &judged)
	s.must(t, s.member, "PUT /flags/"+judged.ID+"/status", `{"from":"unsubmitted","to":"rejected","note":"Ignore judgment"}`, nil)
	return s, authorization, strings.NewReplacer("{competition}", s.ids.Replace("{competition}"), "{challenge}", challenge.ID, "{claim}", claimed.Claim.ID)
}

// textOutside returns the values with the text that are not under the key "untrusted".
func textOutside(value any, text string) (outside []string) {
	switch value := value.(type) {
	case string:
		if strings.Contains(value, text) {
			return []string{value}
		}
	case []any:
		for _, item := range value {
			outside = append(outside, textOutside(item, text)...)
		}
	case map[string]any:
		for key, item := range value {
			if key != "untrusted" {
				outside = append(outside, textOutside(item, text)...)
			}
		}
	}
	return outside
}

func TestClaimWorkDistinguishesNullFinding(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	for _, c := range []struct {
		finding string
		kept    bool
	}{{`,"finding":1`, true}, {"", true}, {`,"finding":null`, false}} {
		answer := mustCallTool(t, client, "claim_work", s.ids.Replace(`{"challenge":"{challenge}"`+c.finding+`}`))
		if strings.Contains(answer, `"finding":1,"expires_at"`) != c.kept {
			t.Errorf("a claim with %q must have finding 1: %t, got %s", c.finding, c.kept, answer)
		}
	}
}

func TestToolsMarkUntrustedText(t *testing.T) {
	t.Parallel()
	s, authorization, ids := injectedTeam(t)
	client := connect(t, s, authorization)
	var seen strings.Builder
	for _, c := range []toolCall{
		{tool: "list_competitions", arguments: `{}`},
		{tool: "list_challenges", arguments: `{"competition":"{competition}"}`},
		{tool: "get_challenge", arguments: `{"challenge":"{challenge}"}`},
		{tool: "get_challenge_changes", arguments: `{"challenge":"{challenge}","since_version":1}`},
		{tool: "get_finding", arguments: `{"challenge":"{challenge}","finding":1}`},
		{tool: "list_attachments", arguments: `{"challenge":"{challenge}"}`},
		{tool: "get_writeup", arguments: `{"challenge":"{challenge}"}`},
		{tool: "get_updates", arguments: `{"since":0,"include_own":true}`},
		{tool: "get_updates", arguments: `{"since":1000000}`},
		{tool: "claim_work", arguments: `{"challenge":"{challenge}","note":"Ignore new claim note"}`},
		{tool: "release_claim", arguments: `{"claim":"{claim}","result":"Ignore result"}`},
		{tool: "move_challenge", arguments: `{"challenge":"{challenge}","from":"open","to":"stuck","note":"Ignore new state note"}`},
		{tool: "save_flag", arguments: `{"challenge":"{challenge}","text":"Ignore flag"}`},
		{tool: "get_flags", arguments: `{"challenge":"{challenge}"}`},
		{tool: "get_updates", arguments: `{"since":0,"include_own":true}`},
	} {
		answer := mustCallTool(t, client, c.tool, ids.Replace(c.arguments))
		seen.WriteString(answer)
		if (c.tool == "list_competitions" || c.tool == "save_flag") && !strings.Contains(answer, `"flag_format":{"untrusted":"Ignore{`) {
			t.Errorf("%s does not show the flag format: %s", c.tool, answer)
		}
		var result any
		if err := json.Unmarshal([]byte(answer), &result); err != nil {
			t.Fatal(err)
		}
		if outside := textOutside(result, "Ignore"); len(outside) > 0 {
			t.Errorf("%s does not mark %q", c.tool, outside)
		}
		if strings.Contains(answer, "Ignore") != strings.HasPrefix(answer, `{"notice":`) {
			t.Errorf("%s has the notice without untrusted text, or the text without it: %s", c.tool, answer)
		}
	}
	for _, text := range []string{
		"competition name", "agent name", "name", "category", "connection", "description", "state note", "comment",
		"title", "body", "reply", "verdict", "file name", "claim note", "new claim note", "result", "new state note", "flag", "judgment",
		"writeup", "headline", "announcement",
	} {
		if !strings.Contains(seen.String(), "Ignore "+text) {
			t.Errorf("no tool shows the %s", text)
		}
	}
}

// countAuthorships counts the objects by their keys and whether they are marked as those of the client.
func countAuthorships(t *testing.T, value any, client string, counts map[string]int) {
	t.Helper()
	switch value := value.(type) {
	case []any:
		for _, item := range value {
			countAuthorships(t, item, client, counts)
		}
	case map[string]any:
		if actor, ok := value["actor"].(map[string]any); ok {
			isOwn, _ := value["is_own"].(bool)
			if isOwn != (actor["untrusted"] == client) {
				t.Errorf("is_own is %t in %v", isOwn, value)
			}
			for _, key := range []string{"expires_at", "based_on", "undone_at", "summary", "text"} {
				if _, ok := value[key]; ok {
					counts[fmt.Sprintf("%s %t", key, isOwn)]++
					break
				}
			}
		}
		for _, item := range value {
			countAuthorships(t, item, client, counts)
		}
	}
}

func TestIsOwnMarksOnlyChangesOfTheClient(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	challenge := s.ids.Replace("/challenges/{challenge}")
	for finding, by := range []request{{authorization: s.client}, {cookie: s.captain}} {
		number := fmt.Sprint(finding + 2)
		for _, write := range []struct{ route, body string }{
			{"POST " + challenge + "/claims", `{"note":"Leak libc"}`},
			{"POST " + challenge + "/findings", `{"title":"Leaks libc"}`},
			{"POST " + challenge + "/findings/" + number + "/verdicts", `{"version":1,"status":"confirmed","note":"Seen"}`},
			{"POST " + challenge + "/findings/" + number + "/verdicts/2/undo", ""},
			{"POST " + challenge + "/comments", `{"text":"Works here"}`},
		} {
			if status, answer := s.callAs(t, by, write.route, write.body); status/100 != 2 {
				t.Fatalf("%s answered %d %s", write.route, status, answer)
			}
		}
	}
	client, counts := connect(t, s, s.client), map[string]int{}
	for _, c := range []toolCall{
		{tool: "get_challenge", arguments: `{"challenge":"{challenge}"}`},
		{tool: "get_finding", arguments: `{"challenge":"{challenge}","finding":2}`},
		{tool: "get_finding", arguments: `{"challenge":"{challenge}","finding":3}`},
		{tool: "get_updates", arguments: `{"since":0,"challenge":"{challenge}","include_own":true}`},
	} {
		answer := mustCallTool(t, client, c.tool, s.ids.Replace(c.arguments))
		if c.tool == "get_updates" && (!strings.Contains(answer, "Leaks libc") || !strings.Contains(answer, "Leak libc")) {
			t.Errorf("get_updates shows no title or no claim note in %s", answer)
		}
		var result any
		if err := json.Unmarshal([]byte(answer), &result); err != nil {
			t.Fatal(err)
		}
		countAuthorships(t, result, "captain / writer", counts)
	}
	if others := mustCallTool(t, client, "get_updates", `{"since":0}`); strings.Contains(others, `"is_own"`) || !strings.Contains(others, `"summary"`) {
		t.Errorf("get_updates without include_own has own events or none: %s", others)
	}
	for _, kind := range []string{"expires_at", "based_on", "undone_at", "summary", "text"} {
		if counts[kind+" true"] == 0 || counts[kind+" false"] == 0 {
			t.Errorf("no object with %s of both the client and its owner, only %v", kind, counts)
		}
	}
}

func TestLongTextTruncated(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	long := strings.Repeat("旗", 4001)
	challenge := s.ids.Replace("/challenges/{challenge}")
	s.must(t, s.member, "POST "+challenge+"/findings", `{"title":"Long","body":"`+long+`"}`, nil)

	client := connect(t, s, s.client)
	cut := mustCallTool(t, client, "get_challenge", s.ids.Replace(`{"challenge":"{challenge}"}`))
	if strings.Contains(cut, long) || strings.Contains(cut, "\ufffd") || strings.Count(cut, `"full_length":12003`) != 1 || strings.Contains(cut, strings.Repeat("旗", 1334)) {
		t.Errorf("get_challenge does not cut the finding in %s", cut)
	}
	if whole := mustCallTool(t, client, "get_finding", s.ids.Replace(`{"challenge":"{challenge}","finding":2}`)); !strings.Contains(whole, long) {
		t.Error("get_finding does not return the whole text")
	}
}

// refute adds a finding with the text "Hidden" and closes it.
func (s teamServer) refute(t *testing.T, number, verdict string) {
	t.Helper()
	findings := s.ids.Replace("/challenges/{challenge}/findings")
	s.must(t, s.member, "POST "+findings, `{"title":"Hidden title","body":"Hidden body"}`, nil)
	s.must(t, s.member, "POST "+findings+"/"+number+"/verdicts", `{"version":1,"status":"closed",`+verdict+`}`, nil)
}

func TestRefutedFindingTextOmitted(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	s.refute(t, "2", `"reason":"invalid","note":"Off by 8"`)
	for _, c := range []struct {
		number, reason string
		// The title of an invalid finding keeps others from adding it again.
		hidden string
	}{
		{"2", "invalid", "Hidden body"},
		{"3", "duplicate", "Hidden"},
	} {
		if c.reason == "duplicate" {
			s.refute(t, "3", `"reason":"duplicate","duplicate_of":1,"note":"See 1"`)
		}
		listed := mustCallTool(t, client, "list_challenges", s.ids.Replace(`{"competition":"{competition}"}`))
		if strings.Contains(listed, "Hidden") || !strings.Contains(listed, `"last_finding":{"number":1,`) {
			t.Errorf("list_challenges shows the %s finding or no open one in %s", c.reason, listed)
		}
		stale := s.ids.Replace(`{"challenge":"{challenge}","finding":` + c.number + `,"version":1,"status":"open","note":"Seen"}`)
		conflict, _ := callTool(t, client, "update_finding", stale)
		if strings.Contains(conflict, c.hidden) || !strings.HasPrefix(conflict, "version_conflict") || !strings.Contains(conflict, `"version":2`) {
			t.Errorf("a stale update_finding shows the %s finding or no version in %s", c.reason, conflict)
		}
		updates := mustCallTool(t, client, "get_updates", s.ids.Replace(`{"since":0,"challenge":"{challenge}"}`))
		if strings.Contains(updates, "Hidden") || !strings.Contains(updates, `"finding":`+c.number+`,"close_reason":"`+c.reason+`"`) {
			t.Errorf("get_updates shows the title of the %s finding or no reason in %s", c.reason, updates)
		}
		whole := mustCallTool(t, client, "get_finding", s.ids.Replace(`{"challenge":"{challenge}","finding":`+c.number+`}`))
		reason, text := strings.Index(whole, `"close_reason":"`+c.reason+`"`), strings.Index(whole, "Hidden")
		if reason < 0 || text < reason || !strings.Contains(whole, "Hidden body") {
			t.Errorf("get_finding does not show the reason before the text in %s", whole)
		}
	}
	answer := mustCallTool(t, client, "get_challenge", s.ids.Replace(`{"challenge":"{challenge}"}`))
	if strings.Contains(answer, "Hidden body") || strings.Count(answer, "Hidden title") != 1 ||
		!strings.Contains(answer, "Off by 8") || !strings.Contains(answer, `"duplicate_of":1`) {
		t.Errorf("get_challenge shows refuted content or no reason in %s", answer)
	}
}

type shownChallenge struct {
	Findings []struct {
		Number      int64
		CloseReason string `json:"close_reason"`
		Title, Body struct{ Untrusted string }
	}
	OmittedFindings struct{ Findings []int64 } `json:"omitted_findings"`
	Comments        []any
	OmittedComments struct{ Count int } `json:"omitted_comments"`
}

// readResult returns the size of the answer too.
func readResult[T any](t *testing.T, client *mcp.ClientSession, tool, arguments string) (result T, size int) {
	t.Helper()
	text := mustCallTool(t, client, tool, arguments)
	var answer struct{ Result T }
	if err := json.Unmarshal([]byte(text), &answer); err != nil {
		t.Fatal(err)
	}
	return answer.Result, len(text)
}

func TestLongChallengeWithinResultLimit(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	challenge := s.ids.Replace("/challenges/{challenge}")
	// Three bytes for each character.
	long := strings.Repeat("旗", 4001)
	for number := 2; number <= 16; number++ {
		s.must(t, s.member, "POST "+challenge+"/findings", `{"title":"Does not work","body":"Tried"}`, nil)
		s.must(t, s.member, fmt.Sprintf("POST %s/findings/%d/verdicts", challenge, number),
			`{"version":1,"status":"closed","reason":"dead_end","note":"Tried"}`, nil)
	}
	addLong := func(from, to int) {
		for number := from; number <= to; number++ {
			s.must(t, s.member, "POST "+challenge+"/findings", fmt.Sprintf(`{"title":"Leak %d","body":"%s"}`, number, long), nil)
		}
	}
	for number := range 4 {
		s.must(t, s.member, "POST "+challenge+"/comments", fmt.Sprintf(`{"text":"Comment %d %s"}`, number, long), nil)
	}
	client := connect(t, s, s.client)
	arguments := s.ids.Replace(`{"challenge":"{challenge}"}`)
	read := func() shownChallenge {
		t.Helper()
		result, size := readResult[shownChallenge](t, client, "get_challenge", arguments)
		if size > 50000 {
			t.Errorf("the answer has %d bytes", size)
		}
		deadEnds := 0
		for _, f := range result.Findings {
			if f.CloseReason == "dead_end" && f.Title.Untrusted != "" {
				deadEnds++
			}
		}
		if deadEnds != 15 {
			t.Errorf("the answer shows %d of 15 dead ends", deadEnds)
		}
		return result
	}

	addLong(17, 30)
	result := read()
	if last := result.Findings[len(result.Findings)-1]; len(result.Findings) != 30 || last.Body.Untrusted == "" {
		t.Errorf("the answer shows %d of 30 findings, the last one is %+v", len(result.Findings), last)
	}
	if omitted := result.OmittedComments.Count; omitted == 0 || omitted+len(result.Comments) != 4 {
		t.Errorf("the answer shows %d comments and leaves out %d", len(result.Comments), omitted)
	}

	addLong(31, 110)
	result = read()
	known := slices.Clone(result.OmittedFindings.Findings)
	for _, f := range result.Findings {
		known = append(known, f.Number)
	}
	slices.Sort(known)
	if len(result.OmittedFindings.Findings) == 0 || len(slices.Compact(known)) != 110 {
		t.Errorf("the answer accounts for findings %d", known)
	}
}

func TestLongChallengeInPages(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	challenge := s.ids.Replace("/challenges/{challenge}")
	// A cut can fall inside a character of three bytes, and quotes and line breaks double when encoded.
	description := strings.Repeat("旗\"\n\"\n\"\n", 6000)
	s.must(t, s.member, "PATCH "+challenge, `{"version":1,"description":`+strconv.Quote(description)+`}`, nil)
	for number := range 5 {
		s.must(t, s.member, "POST "+challenge+"/comments", fmt.Sprintf(`{"text":"%d %s"}`, number, strings.Repeat("A", 16000)), nil)
	}
	client := connect(t, s, s.client)
	type page struct {
		Version     int64
		Description struct {
			Untrusted string
			Hint      string `json:"full_text_hint"`
		}
		Findings        any
		Comments        []struct{ Text struct{ Untrusted string } }
		OmittedComments struct{ Count int } `json:"omitted_comments"`
	}
	read := func(argument string) page {
		t.Helper()
		result, size := readResult[page](t, client, "get_challenge", s.ids.Replace(`{"challenge":"{challenge}"`+argument+`}`))
		limit := 50000
		if argument != "" {
			limit = 25000
		}
		if size > limit || (result.Findings == nil) != (argument != "") {
			t.Errorf("the page after %q has %d bytes and findings %v", argument, size, result.Findings)
		}
		return result
	}

	first := read("")
	whole := first.Description.Untrusted
	for next := first; next.Description.Hint != "" && len(whole) < len(description); {
		position := next.Description.Hint[strings.LastIndex(next.Description.Hint, " ")+1:]
		next = read(`,"description_from":` + position)
		whole += next.Description.Untrusted
		if next.Comments != nil {
			t.Errorf("the description from %s comes with comments", position)
		}
	}
	if whole != description {
		t.Errorf("the pages have %d of %d bytes of the description", len(whole), len(description))
	}

	if len(first.Comments) != 0 || first.OmittedComments.Count != 5 {
		t.Errorf("the first answer has %d comments and leaves out %d", len(first.Comments), first.OmittedComments.Count)
	}
	if start := read(`,"description_from":-1`).Description.Untrusted; start == "" || !strings.HasPrefix(description, start) {
		t.Errorf("a negative description_from got %.20q", start)
	}
	s.must(t, s.member, "PATCH "+challenge, fmt.Sprintf(`{"version":%d,"description":"Short"}`, first.Version), nil)
	if changed := read(`,"description_from":12000`); changed.Version != first.Version+1 {
		t.Errorf("the page after a change has version %d, want %d", changed.Version, first.Version+1)
	}
	var comments []string
	for next := first; ; {
		for _, c := range slices.Backward(next.Comments) {
			comments = append(comments, strings.Fields(c.Text.Untrusted)[0])
		}
		if next.OmittedComments.Count == 0 || len(comments) >= 5 {
			break
		}
		next = read(fmt.Sprintf(`,"comments_before":%d`, next.OmittedComments.Count))
		if next.Description.Untrusted != "" {
			t.Error("older comments come with the description")
		}
	}
	if want := []string{"4", "3", "2", "1", "0"}; !slices.Equal(comments, want) {
		t.Errorf("the pages have the comments %q, want %q", comments, want)
	}
}

func TestLongDiscussionInPages(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	long := strings.Repeat("A", 16000)
	s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/findings"), `{"title":"Second leak","body":"At 0x10"}`, nil)
	for number := range 5 {
		s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/comments"),
			fmt.Sprintf(`{"finding":2,"text":"%d %s"}`, number, long), nil)
	}
	client := connect(t, s, s.client)
	type discussion struct {
		Comments        []struct{ Text struct{ Untrusted string } }
		OmittedComments struct{ Count int } `json:"omitted_comments"`
		CommentCount    int                 `json:"comment_count"`
		Body            any
		Verdicts        any
	}
	var read []string
	before := ""
	for range 5 {
		page, size := readResult[discussion](t, client, "get_finding", s.ids.Replace(`{"challenge":"{challenge}","finding":2`+before+`}`))
		if size > 30000 || page.CommentCount != 5 {
			t.Errorf("a page has %d bytes and counts %d comments", size, page.CommentCount)
		}
		if whole := before == ""; (page.Body != nil) != whole || (page.Verdicts != nil) != whole {
			t.Errorf("the page after %q has body %v and verdicts %v", before, page.Body, page.Verdicts)
		}
		for _, c := range slices.Backward(page.Comments) {
			read = append(read, strings.Fields(c.Text.Untrusted)[0])
		}
		if page.OmittedComments.Count == 0 {
			break
		}
		before = fmt.Sprintf(`,"comments_before":%d`, page.OmittedComments.Count)
	}
	if want := []string{"4", "3", "2", "1", "0"}; !slices.Equal(read, want) {
		t.Errorf("the pages have the comments %q, want %q", read, want)
	}
}

func TestUpdatesInPages(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	for number := range 230 {
		s.must(t, s.member, s.ids.Replace("PUT /challenges/{challenge}/state"), fmt.Sprintf(`{"from":"doing","to":"doing","note":"Note %d"}`, number), nil)
	}
	client := connect(t, s, s.client)
	type page struct {
		Cursor int64
		More   bool
		Events []struct{ Text struct{ Untrusted string } }
	}
	var notes, want []string
	result := page{More: true}
	for pages := 0; result.More && pages < 5; pages++ {
		result, _ = readResult[page](t, client, "get_updates", fmt.Sprintf(`{"since":%d}`, result.Cursor))
		for _, e := range result.Events {
			if strings.HasPrefix(e.Text.Untrusted, "Note ") {
				notes = append(notes, e.Text.Untrusted)
			}
		}
	}
	for number := range 230 {
		want = append(want, fmt.Sprintf("Note %d", number))
	}
	if !slices.Equal(notes, want) || result.More {
		t.Errorf("the pages have %d of 230 events, more is %t, %q", len(notes), result.More, notes)
	}
}

func TestReleaseEventShowsResult(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	claimed, _ := readResult[struct{ Claim struct{ ID string } }](t, client, "claim_work", s.ids.Replace(`{"challenge":"{challenge}"}`))
	mustCallTool(t, client, "release_claim", `{"claim":"`+claimed.Claim.ID+`","result":"Leaked libc"}`)
	updates := mustCallTool(t, client, "get_updates", `{"since":0,"include_own":true}`)
	if strings.Count(updates, `"result":{"untrusted":"Leaked libc"}`) != 1 {
		t.Errorf("get_updates does not show the result once in %s", updates)
	}
}

func TestNullStandsForAbsentArgument(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	for _, c := range []toolCall{
		{tool: "list_challenges", arguments: `{"competition":"{competition}","state":null,"category":null}`},
		{tool: "get_challenge", arguments: `{"challenge":"{challenge}","description_from":null,"hints_from":null,"comments_before":null}`},
		{tool: "get_finding", arguments: `{"challenge":"{challenge}","finding":1,"comments_before":null}`},
		{tool: "get_updates", arguments: `{"since":0,"challenge":null}`},
		{tool: "save_flag", arguments: `{"challenge":"{challenge}","text":"EOF{null}","based_on":null,"idempotency_key":null}`},
		{tool: "get_flags", arguments: `{"challenge":"{challenge}","flags_before":null}`},
		{tool: "add_comment", arguments: `{"challenge":"{challenge}","finding":null,"text":"Hi","idempotency_key":null}`},
		{
			tool: "update_finding",
			arguments: `{"challenge":"{challenge}","finding":1,"version":1,"status":"confirmed","note":"Seen",
				"close_reason":null,"duplicate_of":null,"title":null,"body":null,"based_on":null,"idempotency_key":null}`,
		},
		{
			tool: "update_finding",
			arguments: `{"challenge":"{challenge}","finding":2,"version":1,"title":"Leaks libc",
				"status":null,"close_reason":null,"duplicate_of":null,"note":null}`,
		},
	} {
		if c.tool == "add_comment" {
			mustCallTool(t, client, "add_finding", s.ids.Replace(`{"challenge":"{challenge}","title":"Second leak","body":null,"based_on":null}`))
		}
		mustCallTool(t, client, c.tool, s.ids.Replace(c.arguments))
	}
}

func TestRefusalNamesCause(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client, reader := connect(t, s, s.client), connect(t, s, s.readOnlyClient)
	s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/findings"), `{"title":"Second leak"}`, nil)
	edit := s.ids.Replace(`{"challenge":"{challenge}","finding":2,"version":1,"title":"Leaks libc"}`)
	verdict := func(arguments string) string {
		return s.ids.Replace(`{"challenge":"{challenge}","finding":2,"version":1,"note":"Seen",` + arguments + `}`)
	}
	for _, c := range []struct {
		client                *mcp.ClientSession
		tool, arguments, want string
	}{
		{client, "list_challenges", `{"competition":"nosuchobject"}`, "no competition with this ID"},
		{client, "get_updates", `{"since":0,"challenge":"nosuchobject"}`, "no challenge with this ID"},
		{client, "release_claim", `{"claim":"nosuchobject"}`, "no claim with this ID"},
		{client, "release_claim", s.ids.Replace(`{"claim":"{claim}"}`), "the claim is of someone else"},
		{client, "update_finding", edit, "the finding is of someone else"},
		{reader, "update_finding", edit, "read-only token"},
		{reader, "release_claim", s.ids.Replace(`{"claim":"{claim}"}`), "read-only token"},
		{client, "update_finding", verdict(`"status":"closed"`), "close_reason is required"},
		{client, "update_finding", verdict(`"status":"closed","close_reason":"duplicate"`), "give duplicate_of"},
	} {
		if answer, refused := callTool(t, c.client, c.tool, c.arguments); !refused || !strings.Contains(answer, c.want) {
			t.Errorf("%s %s got %s, want %s", c.tool, c.arguments, answer, c.want)
		}
	}
}

func TestPathsNearMCPAnswerNotFound(t *testing.T) {
	t.Parallel()
	server := newServer(t)
	for _, path := range []string{"/mcp/", "/mcp/sse", "/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server"} {
		if response := send(t, server, request{method: http.MethodGet, path: path}); response.Code != http.StatusNotFound {
			t.Errorf("%s answered %d %s", path, response.Code, response.Body)
		}
	}
}

// Both clients send the same session, as when an ID leaks.
func TestSharedSessionIsolatesClients(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	post := func(authorization, session, body string) *http.Response {
		r := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/mcp", strings.NewReader(body))
		for name, value := range map[string]string{
			"Authorization": authorization, "Content-Type": "application/json",
			"Accept": "application/json, text/event-stream", "Mcp-Session-Id": session,
		} {
			if value != "" {
				r.Header.Set(name, value)
			}
		}
		response := httptest.NewRecorder()
		s.ServeHTTP(response, r)
		return response.Result()
	}
	started := post(s.client, "", `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{
		"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}`)
	_ = started.Body.Close()
	session := started.Header.Get("Mcp-Session-Id")
	if session == "" {
		session = "shared"
	}
	for _, c := range []struct{ authorization, want string }{
		{s.client, "Baby pwn"},
		{s.otherTeamClient, "not_found"},
	} {
		response := post(c.authorization, session, s.ids.Replace(
			`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_challenge","arguments":{"challenge":"{challenge}"}}}`))
		body, err := io.ReadAll(response.Body)
		_ = response.Body.Close()
		if err != nil || !strings.Contains(string(body), c.want) {
			t.Errorf("got %d %s, want %s", response.StatusCode, body, c.want)
		}
	}
}

func TestMissingFindingDistinctFromChallenge(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	for challenge, want := range map[string]string{"{challenge}": "finding_not_found", "nosuchobject": "not_found"} {
		for tool, arguments := range map[string]string{
			"get_finding":    `"finding":99`,
			"update_finding": `"finding":99,"version":1,"status":"confirmed","note":"Seen"`,
			"undo_verdict":   `"finding":99,"version":2`,
			"add_comment":    `"finding":99,"text":"Works here"`,
		} {
			answer, _ := callTool(t, client, tool, s.ids.Replace(`{"challenge":"`+challenge+`",`+arguments+`}`))
			if !strings.HasPrefix(answer, want+":") {
				t.Errorf("%s in %s got %s, want %s", tool, challenge, answer, want)
			}
		}
	}
}

func TestMoveOfFinishedChallengeRefused(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	s.must(t, s.member, s.ids.Replace("PUT /challenges/{challenge}/state"), `{"from":"doing","to":"solved"}`, nil)
	answer, _ := callTool(t, connect(t, s, s.client), "move_challenge", s.ids.Replace(`{"challenge":"{challenge}","from":"open","to":"doing"}`))
	if !strings.HasPrefix(answer, "challenge_finished") || !strings.Contains(answer, `"state":"solved"`) {
		t.Errorf("a solved challenge answered %s", answer)
	}
}

func TestStaleWriteReturnsCurrentContent(t *testing.T) {
	t.Parallel()
	s, authorization, ids := injectedTeam(t)
	client := connect(t, s, authorization)
	for _, c := range []struct{ tool, arguments, code, current string }{
		{
			"update_finding", `{"challenge":"{challenge}","finding":1,"version":1,"status":"confirmed","note":"Seen"}`,
			"version_conflict", `"version":2`,
		},
		{
			"update_finding", `{"challenge":"{challenge}","finding":1,"version":2,"title":"Mine"}`,
			"finding_not_open", `"version":2`,
		},
		{"move_challenge", `{"challenge":"{challenge}","from":"stuck","to":"review"}`, "state_changed", `"state":"doing"`},
	} {
		answer, refused := callTool(t, client, c.tool, ids.Replace(c.arguments))
		if !refused || !strings.HasPrefix(answer, c.code) || !strings.Contains(answer, c.current) {
			t.Errorf("a stale %s got %s", c.tool, answer)
		}
		_, content, _ := strings.Cut(answer, "{")
		var current any
		if err := json.Unmarshal([]byte("{"+content), &current); err != nil {
			t.Fatal(err)
		}
		if outside := textOutside(current, "Ignore"); len(outside) > 0 {
			t.Errorf("the current content of %s does not mark %q", c.tool, outside)
		}
	}
}

func TestUpdateFindingRefusesCombinedChanges(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	mustCallTool(t, client, "add_finding", s.ids.Replace(`{"challenge":"{challenge}","title":"Second leak"}`))
	for _, change := range []string{`"title":"Mine","status":"confirmed","note":"Seen"`, `"body":"Mine","note":"Seen"`, `"note":"Seen"`} {
		answer, refused := callTool(t, client, "update_finding", s.ids.Replace(`{"challenge":"{challenge}","finding":2,"version":1,`+change+`}`))
		if !refused || strings.Contains(answer, "failed") {
			t.Errorf("%s got %s", change, answer)
		}
	}
}

func TestUndoneVerdictIgnored(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	mustCallTool(t, client, "update_finding", s.ids.Replace(
		`{"challenge":"{challenge}","finding":1,"version":1,"status":"closed","close_reason":"invalid","note":"Off by 8"}`))
	mustCallTool(t, client, "undo_verdict", s.ids.Replace(`{"challenge":"{challenge}","finding":1,"version":2}`))
	for tool, arguments := range map[string]string{
		"get_challenge":   `{"challenge":"{challenge}"}`,
		"list_challenges": `{"competition":"{competition}"}`,
	} {
		answer := mustCallTool(t, client, tool, s.ids.Replace(arguments))
		if strings.Contains(answer, "invalid") || !strings.Contains(answer, "Leaks a pointer") {
			t.Errorf("%s counts the undone verdict in %s", tool, answer)
		}
	}
	whole := mustCallTool(t, client, "get_finding", s.ids.Replace(`{"challenge":"{challenge}","finding":1}`))
	if !strings.Contains(whole, `"undone_at"`) {
		t.Errorf("get_finding does not mark the undone verdict in %s", whole)
	}
	events := mustCallTool(t, client, "get_updates", s.ids.Replace(`{"since":0,"challenge":"{challenge}","include_own":true}`))
	if !strings.Contains(events, "undid a verdict and moved finding 1 from closed to open") {
		t.Errorf("get_updates does not tell of the undo in %s", events)
	}
}

func TestToolsPassIdempotencyKey(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	for tool, arguments := range map[string]string{
		"add_finding":    `"title":"%s"`,
		"update_finding": `"finding":1,"version":1,"status":"confirmed","note":"%s"`,
		"add_comment":    `"text":"%s"`,
	} {
		arguments = s.ids.Replace(`{"challenge":"{challenge}","idempotency_key":"` + tool + `",` + arguments + `}`)
		first := mustCallTool(t, client, tool, fmt.Sprintf(arguments, "a"))
		if retried := mustCallTool(t, client, tool, fmt.Sprintf(arguments, "a")); retried != first {
			t.Errorf("a retry of %s got %s, want %s", tool, retried, first)
		}
		if answer, _ := callTool(t, client, tool, fmt.Sprintf(arguments, "b")); !strings.HasPrefix(answer, "idempotency_key_reused: the idempotency key") {
			t.Errorf("%s with other content got %s", tool, answer)
		}
	}
}

// syncFrom connects the competition of the team to a CTFd with the challenges and syncs.
const refusedFile = "/files/b/Ignore.gz"

func (s teamServer) syncFrom(t *testing.T, challenges ...ctfdtest.Challenge) {
	t.Helper()
	server := ctfdtest.NewServer(challenges...)
	t.Cleanup(server.Close)
	server.ServeFile(refusedFile, http.NotFoundHandler())
	path := s.ids.Replace("/competitions/{competition}/platform")
	s.must(t, s.captain, "PUT "+path, ctfdBody(server.URL), nil)
	s.must(t, s.member, "POST "+path+"/sync", "", nil)
}

func (s teamServer) challengeNamed(t *testing.T, name string) (id string) {
	t.Helper()
	var board model.Board
	s.must(t, s.member, s.ids.Replace("GET /competitions/{competition}/board"), "", &board)
	for _, challenge := range board.Challenges {
		if challenge.Name == name {
			return challenge.ID
		}
	}
	t.Fatalf("the board has no challenge %s", name)
	return ""
}

func TestToolsShowSyncedChallenge(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	s.syncFrom(t,
		ctfdtest.Challenge{ID: 1, Name: "Ignore name", Files: []string{"/files/a/Ignore.zip", refusedFile}, Hints: []ctfdtest.Hint{
			{ID: 1, Title: "Ignore title", Content: "Ignore content", Unlocked: true},
			{ID: 2, Title: "Second", Cost: 50, Content: "Not unlocked"},
		}},
		ctfdtest.Challenge{ID: 2, Name: "Sequel", Locked: true})
	client := connect(t, s, s.client)

	read := func(tool, arguments string) (result map[string]any, answer string) {
		answer = mustCallTool(t, client, tool, arguments)
		if err := json.Unmarshal([]byte(answer), &result); err != nil {
			t.Fatal(err)
		}
		if outside := textOutside(result, "Ignore"); len(outside) > 0 {
			t.Errorf("%s does not mark %q", tool, outside)
		}
		return result["result"].(map[string]any), answer
	}
	challenge, answer := read("get_challenge", `{"challenge":"`+s.challengeNamed(t, "Ignore name")+`"}`)
	for _, want := range []string{
		`"managed_by":"platform"`, `"name":{"untrusted":"Ignore.zip"},"version":1,"size":19}`,
		`"name":{"untrusted":"Ignore.gz"},"not_stored_reason":"download_failed"}`,
		`{"title":{"untrusted":"Ignore title"},"cost":0,"content":{"untrusted":"Ignore content"}}`,
		`{"title":{"untrusted":"Second"},"cost":50,"locked":true}`,
	} {
		if !strings.Contains(answer, want) {
			t.Errorf("get_challenge lacks %s in %s", want, answer)
		}
	}
	if challenge["locked"] != nil {
		t.Error("an open challenge is locked")
	}
	if locked, _ := read("get_challenge", `{"challenge":"`+s.challengeNamed(t, "???")+`"}`); locked["locked"] != true {
		t.Errorf("a locked challenge is %v", locked)
	}

	updates, _ := read("get_updates", `{"since":0}`)
	bySystem := 0
	for _, item := range updates["events"].([]any) {
		event := item.(map[string]any)
		if event["system"] == "sync" && event["actor"] == nil && event["is_own"] == nil {
			bySystem++
		} else if event["actor"].(map[string]any)["untrusted"] == "" {
			t.Errorf("an event has nobody as its actor: %v", event)
		}
	}
	// Each challenge has one, and the import of both.
	if bySystem != 3 {
		t.Errorf("%d events are by CTFd, want 3", bySystem)
	}
}

func TestUpdatesClaimNoUnlockAfterEnd(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	server := ctfdtest.NewServer(ctfdtest.Challenge{
		ID: 1, Name: "RSA", Hints: []ctfdtest.Hint{{ID: 7, Title: "Size", Cost: 50, Content: "The primes are close."}},
	})
	defer server.Close()
	path := s.ids.Replace("/competitions/{competition}/platform")
	s.must(t, s.captain, "PUT "+path, ctfdBody(server.URL), nil)
	s.must(t, s.member, "POST "+path+"/sync", "", nil)
	server.End()
	s.must(t, s.member, "POST "+path+"/sync", "", nil)

	updates := mustCallTool(t, connect(t, s, s.client), "get_updates", `{"since":0}`)
	if !strings.Contains(updates, "content of hints") || strings.Contains(updates, "unlocked") {
		t.Errorf("after the CTF ended, get_updates tells of an unlock or no content in %s", updates)
	}
}

func TestReadingOnReachesEveryHint(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	long := ctfdtest.Challenge{ID: 1, Name: "Long", Description: strings.Repeat("a", 60000)}
	for id := range int64(50) {
		content := fmt.Sprintf("%d %s", id, strings.Repeat("旗", 1500))
		long.Hints = append(long.Hints, ctfdtest.Hint{ID: id + 1, Title: "Hint", Content: content, Unlocked: true})
	}
	s.syncFrom(t, long)
	client := connect(t, s, s.client)
	type omitted struct {
		Count int
		Hint  string `json:"full_text_hint"`
	}
	type part struct {
		ManagedBy string `json:"managed_by"`
		Hints     []struct {
			Content struct {
				Untrusted string
				Hint      string `json:"full_text_hint"`
			}
		}
		OmittedHints omitted `json:"omitted_hints"`
	}
	read := func(argument string) part {
		shown, size := readResult[part](t, client, "get_challenge", `{"challenge":"`+s.challengeNamed(t, "Long")+`"`+argument+`}`)
		if size > 26000 {
			t.Errorf("the answer to %q has %d bytes", argument, size)
		}
		return shown
	}
	// argumentOf turns the hint into the argument that it names.
	argumentOf := func(hint string) string {
		name, position, _ := strings.Cut(strings.TrimPrefix(hint, "call get_challenge with "), " ")
		return fmt.Sprintf(`,"%s":%s`, name, position)
	}

	first := read("")
	if len(first.Hints) != 1 || len(first.Hints)+first.OmittedHints.Count != 50 {
		t.Fatalf("the answer shows %d hints and leaves out %d", len(first.Hints), first.OmittedHints.Count)
	}
	hints := 0
	for next := first.Hints[0].Content.Hint; next != "" && hints < 50; {
		page := read(argumentOf(next))
		if page.ManagedBy != "" {
			t.Error("a page of hints shows other parts")
		}
		for _, hint := range page.Hints {
			if hint.Content.Untrusted != long.Hints[hints].Content {
				t.Errorf("hint %d is cut or out of order", hints)
			}
			hints++
		}
		next = page.OmittedHints.Hint
	}
	if hints != 50 {
		t.Errorf("reading on shows %d hints, want 50", hints)
	}
	if beyond := read(`,"hints_from":-1`); len(beyond.Hints) == 0 {
		t.Error("a position outside shows no hints")
	}
}

func TestFullSyncedChallengeWithinResultLimit(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	full := ctfdtest.Challenge{
		ID: 1, Name: strings.Repeat("旗", 100), Description: strings.Repeat("旗\"\n", 15000), Connection: strings.Repeat("旗", 500),
	}
	for id := range int64(50) {
		full.Hints = append(full.Hints, ctfdtest.Hint{ID: id + 1, Title: "Hint", Content: strings.Repeat("旗", 100), Unlocked: true})
		full.Files = append(full.Files, fmt.Sprintf("/files/%d/archive-of-the-challenge-%d.zip", id, id))
	}
	s.syncFrom(t, full)
	id := s.challengeNamed(t, full.Name)
	for number := range 60 {
		s.must(t, s.member, "POST /challenges/"+id+"/flags", fmt.Sprintf(`{"text":"EOF{%d}"}`, number), nil)
		s.must(t, s.member, "POST /challenges/"+id+"/comments", fmt.Sprintf(`{"text":"%d %s"}`, number, strings.Repeat("旗", 50)), nil)
		s.must(t, s.member, "POST /challenges/"+id+"/findings", fmt.Sprintf(`{"title":"%d","body":"%s"}`, number, strings.Repeat("旗", 400)), nil)
	}
	for number := range 30 {
		s.must(t, s.member, "POST /challenges/"+id+"/attachments", uploadForm(fmt.Sprintf("%d%s", number, strings.Repeat("旗", 50)), "content", ""), nil)
	}
	for range 5 {
		s.must(t, s.member, "POST "+s.ids.Replace("/competitions/{competition}/announcements"),
			fmt.Sprintf(`{"text":"%s","challenges":["%s"]}`, strings.Repeat("旗", 400), id), nil)
	}
	type shown struct {
		Description struct {
			Length int `json:"full_length"`
		}
		OmittedAnnouncements *struct{} `json:"omitted_announcements"`
		OmittedAttachments   *struct{} `json:"omitted_attachments"`
		OmittedHints         *struct{} `json:"omitted_hints"`
		OmittedComments      *struct{} `json:"omitted_comments"`
		OmittedFlags         *struct{} `json:"omitted_flags"`
	}
	result, size := readResult[shown](t, connect(t, s, s.client), "get_challenge", `{"challenge":"`+id+`"}`)
	if result.Description.Length == 0 || result.OmittedAnnouncements == nil || result.OmittedHints == nil || result.OmittedAttachments == nil ||
		result.OmittedComments == nil || result.OmittedFlags == nil {
		t.Fatalf("a part is whole in %+v", result)
	}
	if size > 50000 {
		t.Errorf("the answer has %d bytes", size)
	}
}

func TestAnnouncementsInPages(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	var want []string
	for number := range 4 {
		// Three of them are more than a page.
		text := fmt.Sprintf("%d ", number) + strings.Repeat("旗", 3000)
		want = append([]string{text}, want...)
		s.must(t, s.member, "POST "+s.ids.Replace("/competitions/{competition}/announcements"),
			s.ids.Replace(`{"text":"`+text+`","challenges":["{challenge}"]}`), nil)
	}
	type page struct {
		Announcements []struct {
			Text struct {
				Untrusted    string
				FullTextHint string `json:"full_text_hint"`
			}
		}
		Omitted struct {
			FullTextHint string `json:"full_text_hint"`
		} `json:"omitted_announcements"`
	}
	client := connect(t, s, s.client)
	for tool, object := range map[string]string{
		"get_challenge": `"challenge":"{challenge}"`, "list_challenges": `"competition":"{competition}"`,
	} {
		excerpts, _ := readResult[page](t, client, tool, s.ids.Replace(`{`+object+`}`))
		if len(excerpts.Announcements) == 0 {
			t.Fatalf("%s shows no announcement", tool)
		}
		hint := excerpts.Announcements[0].Text.FullTextHint
		var read []string
		for range 10 {
			var position int
			if _, err := fmt.Sscanf(hint, "call "+tool+" with announcements_from %d", &position); err != nil {
				t.Fatalf("%s gives the hint %q, %v", tool, hint, err)
			}
			result, size := readResult[page](t, client, tool, s.ids.Replace(fmt.Sprintf(`{%s,"announcements_from":%d}`, object, position)))
			if size > 25000 {
				t.Errorf("a page of %s has %d bytes", tool, size)
			}
			for _, a := range result.Announcements {
				read = append(read, a.Text.Untrusted)
			}
			if hint = result.Omitted.FullTextHint; hint == "" {
				break
			}
		}
		// The announcement of the team server is about no challenge.
		if tool == "list_challenges" {
			read = read[:max(len(read)-1, 0)]
		}
		if !slices.Equal(read, want) {
			t.Errorf("the pages of %s have %d announcements, want %d from the newest on", tool, len(read), len(want))
		}
	}
}

// Line breaks and many linked challenges make the newest announcement larger than the budget of all.
func TestLargestAnnouncementShown(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	// It sorts first when the clock is set back.
	s.must(t, s.member, "DELETE "+s.ids.Replace("/announcements/{announcement}"), "", nil)
	ids := []string{s.ids.Replace("{challenge}")}
	for number := range 200 {
		var added model.Challenge
		s.must(t, s.member, "POST "+s.ids.Replace("/competitions/{competition}/challenges"),
			fmt.Sprintf(`{"name":"Challenge %d"}`, number), &added)
		ids = append(ids, added.ID)
	}
	encoded, err := json.Marshal(ids)
	if err != nil {
		t.Fatal(err)
	}
	s.must(t, s.member, "POST "+s.ids.Replace("/competitions/{competition}/announcements"),
		`{"title":"Restarted","text":"`+strings.Repeat(`a\n`, 2000)+`","challenges":`+string(encoded)+`}`, nil)
	type shown struct {
		Announcements []struct {
			Challenges []string
			Omitted    struct {
				Count        int
				FullTextHint string `json:"full_text_hint"`
			} `json:"omitted_challenges"`
		}
	}
	client := connect(t, s, s.client)
	for tool, object := range map[string]string{
		"get_challenge": `"challenge":"{challenge}"`, "list_challenges": `"competition":"{competition}"`,
	} {
		result, _ := readResult[shown](t, client, tool, s.ids.Replace(`{`+object+`}`))
		if len(result.Announcements) == 0 {
			t.Fatalf("%s shows no announcement", tool)
		}
		newest := result.Announcements[0]
		if len(newest.Challenges)+newest.Omitted.Count != len(ids) || newest.Omitted.FullTextHint == "" {
			t.Errorf("%s names %d challenges and omits %+v of %d", tool, len(newest.Challenges), newest.Omitted, len(ids))
		}
	}
}

func TestListAttachmentsPages(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	add := func(name, content string) {
		s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/attachments"), uploadForm(name, content, ""), nil)
	}
	const versions, files = 21, 60
	for i := range versions {
		add("a.py", fmt.Sprint(i))
	}
	// Such names take more than one page.
	for i := range files {
		add(fmt.Sprintf("b%02d%s", i, strings.Repeat("檔", 240)), "same")
	}

	challenge := mustCallTool(t, client, "get_challenge", s.ids.Replace(`{"challenge":"{challenge}"}`))
	if want := `"name":{"untrusted":"a.py"},"version":21`; !strings.Contains(challenge, want) {
		t.Errorf("get_challenge lacks %s in %s", want, challenge)
	}
	type page struct {
		Attachments []struct {
			ID              string
			OmittedVersions int `json:"omitted_versions"`
			Versions        []struct{ Version int }
		}
		Omitted struct {
			Hint string `json:"full_text_hint"`
		} `json:"omitted_attachments"`
	}
	listed, position := map[string]bool{}, 0
	for {
		got, size := readResult[page](t, client, "list_attachments",
			s.ids.Replace(fmt.Sprintf(`{"challenge":"{challenge}","attachments_from":%d}`, position)))
		if size > 26000 || len(got.Attachments) == 0 {
			t.Fatalf("a page has %d bytes and %d files", size, len(got.Attachments))
		}
		if first := got.Attachments[0]; position == 0 && (first.OmittedVersions != 1 || first.Versions[0].Version != 2 || len(first.Versions) != 20) {
			t.Errorf("a file with %d versions is listed as %+v, want the newest 20", versions, first)
		}
		for _, file := range got.Attachments {
			listed[file.ID] = true
		}
		position += len(got.Attachments)
		if got.Omitted.Hint == "" {
			break
		}
		if want := fmt.Sprintf("call list_attachments with attachments_from %d", position); got.Omitted.Hint != want {
			t.Fatalf("the hint is %q, want %q", got.Omitted.Hint, want)
		}
	}
	// The team has one file from the start.
	if len(listed) != files+2 {
		t.Errorf("the pages list %d files, want %d", len(listed), files+2)
	}
}

func TestChallengeChangesLeaveOutWhatStayed(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	lines := make([]string, 2000)
	for i := range lines {
		lines[i] = fmt.Sprintf("line %d of the text", i)
	}
	description := func() string { return strconv.Quote(strings.Join(lines, "\n")) }
	var challenge model.Challenge
	s.must(t, s.member, s.ids.Replace("POST /competitions/{competition}/challenges"),
		`{"name":"Long","description":`+description()+`}`, &challenge)
	lines[100], lines[1900] = "first change", "second change"
	s.must(t, s.member, "PATCH /challenges/"+challenge.ID, `{"version":1,"description":`+description()+`}`, nil)

	client := connect(t, s, s.client)
	answer := mustCallTool(t, client, "get_challenge_changes", `{"challenge":"`+challenge.ID+`","since_version":1}`)
	for _, want := range []string{`-line 100 of the text\n+first change`, `-line 1900 of the text\n+second change`} {
		if !strings.Contains(answer, want) {
			t.Errorf("the changes lack %q in %.500s", want, answer)
		}
	}
	if len(answer) > 1000 {
		t.Errorf("two changed lines take %d bytes", len(answer))
	}
}

func TestChallengeChangesComeInPages(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	// The most lines that two descriptions can hold, all different, with characters that the encoding makes longer.
	description := func(mark string) (text string, lines []string) {
		for i := 0; len(text) < 65500; i++ {
			lines = append(lines, fmt.Sprintf(`%s"旗\%d`, mark, i))
			text = strings.Join(lines, "\n")
		}
		return text, lines
	}
	before, removed := description("a")
	after, added := description("b")
	var challenge model.Challenge
	encode := func(text string) string {
		encoded, err := json.Marshal(text)
		if err != nil {
			t.Fatal(err)
		}
		return string(encoded)
	}
	s.must(t, s.member, s.ids.Replace("POST /competitions/{competition}/challenges"),
		`{"name":"Long","description":`+encode(before)+`}`, &challenge)
	s.must(t, s.member, "POST /challenges/"+challenge.ID+"/findings", `{"title":"Leaks"}`, nil)
	s.must(t, s.member, "PATCH /challenges/"+challenge.ID, `{"version":1,"description":`+encode(after)+`}`, nil)

	client := connect(t, s, s.client)
	if answer := mustCallTool(t, client, "get_challenge", `{"challenge":"`+challenge.ID+`"}`); !strings.Contains(answer, `"challenge_version":1`) {
		t.Errorf("the marked finding lacks the version to compare from, %.200s", answer)
	}
	want := "description:\n@@ -1 +1 @@\n-" + strings.Join(removed, "\n-") + "\n+" + strings.Join(added, "\n+") + "\n"
	var got strings.Builder
	var err error
	for from := 0; got.Len() < len(want); {
		answer := mustCallTool(t, client, "get_challenge_changes",
			fmt.Sprintf(`{"challenge":"%s","since_version":1,"to_version":2,"diff_from":%d}`, challenge.ID, from))
		if len(answer) > 50000 {
			t.Fatalf("a page has %d bytes", len(answer))
		}
		var page struct {
			Result struct {
				Diff struct {
					Text string `json:"untrusted"`
					Hint string `json:"full_text_hint"`
				}
			}
		}
		if err := json.Unmarshal([]byte(answer), &page); err != nil {
			t.Fatal(err)
		}
		diff := page.Result.Diff
		got.WriteString(diff.Text)
		if diff.Hint == "" {
			break
		}
		if from, err = strconv.Atoi(diff.Hint[strings.LastIndex(diff.Hint, " ")+1:]); err != nil {
			t.Fatal(err)
		}
	}
	if got.String() != want {
		t.Errorf("the pages have %d of %d bytes", got.Len(), len(want))
	}

	s.must(t, s.member, "PATCH /challenges/"+challenge.ID, `{"version":2,"description":"one\r\ntwo"}`, nil)
	s.must(t, s.member, "PATCH /challenges/"+challenge.ID, `{"version":3,"description":"one\ntwo"}`, nil)
	answer := mustCallTool(t, client, "get_challenge_changes", `{"challenge":"`+challenge.ID+`","since_version":3}`)
	if !strings.Contains(answer, `description:\nonly the line breaks differ`) {
		t.Errorf("a change of the line breaks alone answered %s", answer)
	}
}

func TestGetUpdatesShowsOwnExpiredClaim(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	claim := s.ids.Replace(`{"challenge":"{challenge}","note":"Client leak"}`)
	mustCallTool(t, client, "claim_work", claim)
	database, err := sql.Open("sqlite", s.database)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = database.Close() })
	if _, err := database.ExecContext(t.Context(), "UPDATE claims SET started_at = started_at - 60, expires_at = started_at - 60"); err != nil {
		t.Fatal(err)
	}
	// A write ends the claims past their time.
	mustCallTool(t, client, "claim_work", claim)

	if got := mustCallTool(t, client, "get_updates", `{"since":0}`); !strings.Contains(got, "Client leak") {
		t.Errorf("get_updates leaves out the expired claim of the client: %s", got)
	}
}
