package httpapi

import (
	"fmt"
	"net/http"
	"reflect"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestEditKeepsAbsentFieldsAndClearsEmptyOnes(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := s.ids.Replace("PATCH /competitions/{competition}")
	edit := func(version int, details string) (competition model.Competition) {
		t.Helper()
		body := fmt.Sprintf(`{"version":%d,"name":"CTF","starts_at":null,"ends_at":null%s}`, version, details)
		s.must(t, s.member, route, body, &competition)
		return competition
	}
	empty := edit(1, "")
	if empty.Handle != "ctf" {
		t.Fatalf("the handle is %q, want the old one", empty.Handle)
	}
	full := edit(1, `,"format":"jeopardy","website":"https://ctf.example","ctftime_url":"https://ctftime.org/event/1234",
		"weight":24.85,"flag_format":"CTF{...}","team_size":4,"links":[{"label":"Chat","url":"https://chat.example"}],
		"description":"Rules"`)
	if full.Weight == nil || *full.Weight != 24.85 || full.TeamSize == nil || len(full.Links) != 1 {
		t.Fatalf("the competition is %+v, want its details", full)
	}
	if kept := edit(2, ""); !reflect.DeepEqual(kept, full) {
		t.Errorf("an edit without details left %+v, want %+v", kept, full)
	}
	cleared := edit(2, `,"format":"","website":"","ctftime_url":"","weight":null,"flag_format":"","team_size":null,
		"links":[],"description":""`)
	empty.Version = cleared.Version
	if !reflect.DeepEqual(cleared, empty) {
		t.Errorf("clearing the details left %+v, want %+v", cleared, empty)
	}
}

func TestEditRefusesNullInsteadOfIgnoringIt(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := s.ids.Replace("PATCH /competitions/{competition}")
	for _, field := range []string{"links", "description"} {
		body := `{"version":1,"name":"CTF","starts_at":null,"ends_at":null,"` + field + `":null}`
		if status, answer := s.call(t, s.member, route, body); status != http.StatusUnprocessableEntity {
			t.Errorf("null for %s got %d %s, want 422", field, status, answer)
		}
	}
}
