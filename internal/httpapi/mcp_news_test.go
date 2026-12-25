package httpapi

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

type shownNews struct {
	State string `json:"challenge_state"`
	News  []struct{ Summary string }
	// Omitted has the hint of get_updates with the seq to go on from.
	Omitted struct {
		Count int
		Hint  string `json:"full_text_hint"`
	} `json:"omitted_news"`
}

func (n shownNews) summaries() string {
	texts := []string{}
	for _, item := range n.News {
		texts = append(texts, item.Summary)
	}
	return strings.Join(texts, "; ")
}

func (s teamServer) comment(t *testing.T, count int) {
	t.Helper()
	for range count {
		s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/comments"), `{"text":"Look again"}`, nil)
	}
}

func (s teamServer) newsOf(t *testing.T, client *mcp.ClientSession, tool, arguments string) shownNews {
	t.Helper()
	var news shownNews
	if err := json.Unmarshal([]byte(mustCallTool(t, client, tool, s.ids.Replace(arguments))), &news); err != nil {
		t.Fatal(err)
	}
	return news
}

func TestNewsShownOnce(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client, sibling := connect(t, s, s.client), connect(t, s, s.readOnlyClient)
	path := s.ids.Replace("/challenges/{challenge}")
	const flags, comment = `{"challenge":"{challenge}"}`, `{"challenge":"{challenge}","text":"Mine"}`
	if first := s.newsOf(t, client, "get_challenge", flags); len(first.News) > 0 {
		t.Errorf("the first read has the news %s", first.summaries())
	}
	s.newsOf(t, sibling, "get_challenge", flags)

	s.must(t, s.member, "POST "+path+"/findings/1/verdicts", `{"version":1,"status":"closed","reason":"dead_end","note":"No"}`, nil)
	s.must(t, s.member, "POST "+path+"/claims", `{"note":"Renewed"}`, nil)
	want := "moved finding 1 from open to closed as dead_end"
	if got := s.newsOf(t, client, "add_comment", comment).summaries(); got != want {
		t.Errorf("the write brings %q, want %q", got, want)
	}
	if got := s.newsOf(t, client, "get_flags", flags).summaries(); got != "" {
		t.Errorf("the next result repeats %q", got)
	}
	want += "; commented on the challenge"
	if got := s.newsOf(t, sibling, "get_flags", flags).summaries(); got != want {
		t.Errorf("the other client of the same owner gets %q, want %q", got, want)
	}

	s.must(t, s.member, "PUT "+path+"/state", `{"from":"doing","to":"solved"}`, nil)
	for _, want := range []string{"moved the challenge from doing to solved", ""} {
		if got := s.newsOf(t, client, "get_flags", flags); got.State != "solved" || got.summaries() != want {
			t.Errorf("a result on the solved challenge has state %q and news %q, want %q", got.State, got.summaries(), want)
		}
	}
}

func TestNewsLeftOutStaysUnseen(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	const challenge = `{"challenge":"{challenge}"}`
	s.newsOf(t, client, "get_challenge", challenge)
	s.comment(t, 7)
	first := s.newsOf(t, client, "get_flags", challenge)
	if len(first.News) != 5 || first.Omitted.Count != 2 {
		t.Fatalf("the result shows %d of 7 events and leaves out %d", len(first.News), first.Omitted.Count)
	}
	var since int64
	if _, err := fmt.Sscanf(first.Omitted.Hint, "call get_updates with this challenge and since %d", &since); err != nil {
		t.Fatal(err)
	}
	// A cursor beyond what the client has does not count as a read of what lies between.
	s.newsOf(t, client, "get_updates", fmt.Sprintf(`{"since":%d}`, since+1))
	if second := s.newsOf(t, client, "get_flags", challenge); len(second.News) != 2 {
		t.Errorf("the next result shows %d of the 2 events left", len(second.News))
	}

	s.comment(t, 7)
	last := s.newsOf(t, client, "get_flags", challenge)
	if _, err := fmt.Sscanf(last.Omitted.Hint, "call get_updates with this challenge and since %d", &since); err != nil {
		t.Fatal(err)
	}
	page, _ := readResult[struct{ Events []any }](t, client, "get_updates", s.ids.Replace(fmt.Sprintf(`{"since":%d,"challenge":"{challenge}"}`, since)))
	if len(page.Events) != 2 {
		t.Errorf("get_updates shows %d of the 2 events left out", len(page.Events))
	}
	if after := s.newsOf(t, client, "get_flags", challenge); len(after.News) != 0 {
		t.Errorf("the result repeats %d events that get_updates showed", len(after.News))
	}
}

// An agent at work must learn that the challenge is broken without asking.
func TestNewsHasAnnouncement(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	const challenge = `{"challenge":"{challenge}"}`
	s.newsOf(t, client, "get_challenge", challenge)
	s.must(t, s.member, s.ids.Replace("POST /competitions/{competition}/announcements"),
		s.ids.Replace(`{"text":"Down","challenges":["{challenge}"]}`), nil)
	want := "passed on an announcement of the organizers"
	if got := s.newsOf(t, client, "get_flags", challenge).summaries(); got != want {
		t.Errorf("the news are %q, want %q", got, want)
	}
}

func TestRefusedCallKeepsNews(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	const challenge = `{"challenge":"{challenge}"}`
	s.newsOf(t, client, "get_challenge", challenge)
	s.comment(t, 1)
	if _, refused := callTool(t, client, "get_finding", s.ids.Replace(`{"challenge":"{challenge}","finding":99}`)); !refused {
		t.Fatal("get_finding found a finding that does not exist")
	}
	if got := s.newsOf(t, client, "get_flags", challenge); len(got.News) != 1 {
		t.Errorf("after a refused call, the result shows %d events, want 1", len(got.News))
	}
}
