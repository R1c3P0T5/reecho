package store

import (
	"encoding/json"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// clientOf selects the client of a row of the table with the alias, for clientColumn.
func clientOf(alias string) string {
	return "(SELECT json_object('id', id, 'name', name) FROM agents WHERE id = " + alias + ".agent_id)"
}

// clientColumn leaves the actor without a client when the column is NULL.
type clientColumn struct{ actor *model.Actor }

func (c clientColumn) Scan(value any) error {
	encoded, ok := value.(string)
	if !ok {
		return nil
	}
	return json.Unmarshal([]byte(encoded), &c.actor.Client)
}
