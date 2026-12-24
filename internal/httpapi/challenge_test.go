package httpapi

import (
	"net/http"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestEditKeepsOrClearsPoints(t *testing.T) {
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
	s := newTeamServer(t)
	route := s.ids.Replace("PATCH /challenges/{challenge}")
	for _, field := range []string{"name", "category", "description", "connection"} {
		body := `{"version":1,"` + field + `":null}`
		if status, answer := s.call(t, s.member, route, body); status != http.StatusUnprocessableEntity {
			t.Errorf("null for %s got %d %s, want 422", field, status, answer)
		}
	}
}
