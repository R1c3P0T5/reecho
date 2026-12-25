package httpapi

import (
	"slices"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestToolsNameAssignees(t *testing.T) {
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	calls := []struct{ tool, arguments string }{
		{"list_challenges", `{"competition":"{competition}"}`},
		{"get_challenge", `{"challenge":"{challenge}"}`},
	}
	// Only a teammate of the owner has the challenge.
	for _, c := range calls {
		answer := mustCallTool(t, client, c.tool, s.ids.Replace(c.arguments))
		if !strings.Contains(answer, `"assignees":[{"untrusted":`) || strings.Contains(answer, "assigned_to_owner") {
			t.Errorf("%s of a challenge of a teammate answers %s", c.tool, answer)
		}
	}
	var team model.Team
	s.must(t, s.captain, s.ids.Replace("GET /teams/{team}"), "", &team)
	owner := team.Members[slices.IndexFunc(team.Members, func(m model.Member) bool { return m.Name == "captain" })]
	s.must(t, s.captain, s.ids.Replace("PUT /challenges/{challenge}/assignees/")+owner.ID, "", nil)
	for _, c := range calls {
		answer := mustCallTool(t, client, c.tool, s.ids.Replace(c.arguments))
		if !strings.Contains(answer, `{"untrusted":"`+owner.Name+`"}`) || !strings.Contains(answer, `"assigned_to_owner":true`) {
			t.Errorf("%s of a challenge of the owner answers %s", c.tool, answer)
		}
	}
}

func TestNewsGivesReasons(t *testing.T) {
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	const challenge, updates = `{"challenge":"{challenge}"}`, `{"since":0,"challenge":"{challenge}"}`
	s.newsOf(t, client, "get_challenge", challenge)

	s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/findings/1/verdicts"),
		`{"version":1,"status":"closed","reason":"dead_end","note":"The canary blocks it"}`, nil)
	// A person can write a flag into the note of a flag.
	s.must(t, s.member, s.ids.Replace("PUT /flags/{flag}/status"),
		`{"from":"unsubmitted","to":"rejected","note":"EOF{real} is the right one"}`, nil)

	note := `"note":{"untrusted":"The canary blocks it"}`
	news := mustCallTool(t, client, "add_comment", s.ids.Replace(`{"challenge":"{challenge}","text":"Seen"}`))
	listed := mustCallTool(t, client, "get_updates", s.ids.Replace(updates))
	for tool, answer := range map[string]string{"news": news, "get_updates": listed} {
		if !strings.Contains(answer, note) {
			t.Errorf("%s does not say why the finding is closed: %s", tool, answer)
		}
		if strings.Contains(answer, "EOF{real}") || !strings.Contains(answer, "get_flags shows the note") {
			t.Errorf("%s shows the note of the flag or not where to read it: %s", tool, answer)
		}
	}
}
