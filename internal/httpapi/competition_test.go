package httpapi

import (
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestEditWithoutHandleKeepsIt(t *testing.T) {
	s := newTeamServer(t)
	var competition model.Competition
	s.must(t, s.member, s.ids.Replace("PATCH /competitions/{competition}"),
		`{"name":"Renamed","starts_at":null,"ends_at":null}`, &competition)
	if competition.Handle != "ctf" || competition.Name != "Renamed" {
		t.Errorf("the competition is %+v, want a new name and the old handle", competition)
	}
}
