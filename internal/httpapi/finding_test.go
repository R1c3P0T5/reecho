package httpapi

import (
	"net/http"
	"testing"
)

func TestFindingEditRefusesNull(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := s.ids.Replace("PATCH /challenges/{challenge}/findings/{finding}")
	for _, field := range []string{"title", "body", "based_on"} {
		body := `{"version":1,"` + field + `":null}`
		if status, answer := s.call(t, s.member, route, body); status != http.StatusUnprocessableEntity {
			t.Errorf("null for %s got %d %s, want 422", field, status, answer)
		}
	}
}
