package httpapi

import (
	"net/http"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestEditKeepsOrClearsPoints(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := s.ids.Replace("PATCH /challenges/{challenge}")
	for _, step := range []struct {
		body string
		want *int64
	}{
		{`{"version":1,"points":500}`, new(int64(500))},
		{`{"version":1,"category":"pwn"}`, new(int64(500))},
		{`{"version":2,"points":null}`, nil},
	} {
		var challenge model.Challenge
		s.must(t, s.member, route, step.body, &challenge)
		got := challenge.Points
		if (got == nil) != (step.want == nil) || got != nil && *got != *step.want {
			t.Errorf("%s left points %v, want %v", step.body, got, step.want)
		}
	}
}

func TestChallengeEditRefusesNull(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := s.ids.Replace("PATCH /challenges/{challenge}")
	for _, field := range []string{"name", "category", "description", "connection"} {
		body := `{"version":1,"` + field + `":null}`
		if status, answer := s.call(t, s.member, route, body); status != http.StatusUnprocessableEntity {
			t.Errorf("null for %s got %d %s, want 422", field, status, answer)
		}
	}
}

// syncedChallenge connects the competition of the team to CTFd and returns the challenge that the sync imports.
func (s teamServer) syncedChallenge(t *testing.T) string {
	t.Helper()
	s.must(t, s.captain, s.ids.Replace("PUT /competitions/{competition}/platform"), s.ids.Replace(ctfdBody("{ctfd}")), nil)
	s.must(t, s.member, s.ids.Replace("POST /competitions/{competition}/platform/sync"), "", nil)
	var board model.Board
	s.must(t, s.member, s.ids.Replace("GET /competitions/{competition}/board"), "", &board)
	for _, challenge := range board.Challenges {
		if challenge.ManagedBy == model.ManagedByPlatform {
			return challenge.ID
		}
	}
	t.Fatal("the sync imported no challenge")
	return ""
}

func TestManagedChallengeIsNotDeleted(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := "DELETE /challenges/" + s.syncedChallenge(t)
	for _, refused := range []struct {
		name   string
		cookie *http.Cookie
		status int
		code   string
	}{
		{"outsider", s.outsider, http.StatusNotFound, "not_found"},
		{"member", s.member, http.StatusForbidden, "action_not_allowed"},
		{"captain", s.captain, http.StatusConflict, "managed_challenge_not_deletable"},
	} {
		status, answer := s.call(t, refused.cookie, route, "")
		if status != refused.status || !strings.Contains(answer, `"code":"`+refused.code+`"`) {
			t.Errorf("%s got %d %s, want %d %s", refused.name, status, answer, refused.status, refused.code)
		}
	}
	s.must(t, s.captain, s.ids.Replace("DELETE /competitions/{competition}/platform"), "", nil)
	s.must(t, s.captain, route, "", nil)
}
