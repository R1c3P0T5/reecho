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
