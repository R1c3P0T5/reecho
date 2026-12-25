package mcpserver

import (
	"context"

	"github.com/R1c3P0T5/reecho/internal/service"
)

// assignment is who a challenge is given to.
type assignment struct {
	Assignees       []untrustedText `json:"assignees,omitempty"`
	AssignedToOwner bool            `json:"assigned_to_owner,omitempty"`
}

// memberNames holds the names of the members of the team of the agent, by their ID.
func (t tools) memberNames(ctx context.Context, actor service.Actor) (map[string]string, error) {
	team, err := t.service.Team(ctx, actor, actor.TeamID())
	names := map[string]string{}
	for _, m := range team.Members {
		names[m.ID] = m.Name
	}
	return names, err
}

func assignmentOf(actor service.Actor, assignees []string, names map[string]string) assignment {
	var shown assignment
	for _, id := range assignees {
		shown.Assignees = append(shown.Assignees, untrusted(names[id]))
		shown.AssignedToOwner = shown.AssignedToOwner || id == actor.UserID()
	}
	return shown
}
