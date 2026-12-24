package store

import (
	"encoding/json"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// agentOf selects the agent of a row of the table with the alias, for agentColumn.
func agentOf(alias string) string {
	return "(SELECT json_object('id', id, 'name', name) FROM agents WHERE id = " + alias + ".agent_id)"
}

// agentColumn leaves the actor without an agent when the column is NULL.
type agentColumn struct{ actor *model.Actor }

func (c agentColumn) Scan(value any) error {
	encoded, ok := value.(string)
	if !ok {
		return nil
	}
	return json.Unmarshal([]byte(encoded), &c.actor.Agent)
}
