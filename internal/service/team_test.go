package service

import (
	"errors"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestHandleBelongsToOneTeam(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	if _, err := s.CreateTeam(t.Context(), captain, model.Team{Handle: "TEAM", Name: "Other"}); !errors.Is(err, ErrHandleTaken) {
		t.Errorf("the handle of another team in capitals got %v", err)
	}
	handle := "Team"
	team, err := s.UpdateTeam(t.Context(), captain, teamID, model.TeamEdit{Handle: &handle})
	if err != nil {
		t.Fatalf("a new case of the own handle got %v", err)
	}
	if team.Handle != handle || team.Name != "Team" {
		t.Errorf("the team is %+v, want a new handle and the old name", team)
	}
}
