package model

import "time"

// DeletionRetention is how long what was deleted can be restored.
const DeletionRetention = 30 * 24 * time.Hour

type DeletedTeam struct {
	ID        string       `json:"id"`
	Handle    string       `json:"handle" doc:"The one that the team had"`
	Name      string       `json:"name"`
	DeletedBy UserIdentity `json:"deleted_by"`
	DeletedAt time.Time    `json:"deleted_at"`
	PurgedAt  time.Time    `json:"purged_at" doc:"When the team is removed for good"`
}
