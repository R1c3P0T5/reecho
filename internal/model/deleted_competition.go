package model

import "time"

type DeletedCompetition struct {
	ID        string       `json:"id"`
	Handle    string       `json:"handle" doc:"The one that the competition had"`
	Name      string       `json:"name"`
	DeletedBy UserIdentity `json:"deleted_by"`
	DeletedAt time.Time    `json:"deleted_at"`
	PurgedAt  time.Time    `json:"purged_at" doc:"When the competition is removed for good"`
}
