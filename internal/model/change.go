package model

import "time"

// Changes is what happened to the challenges of a competition after an event.
type Changes struct {
	Cursor     int64              `json:"cursor"`
	Since      ChangesSince       `json:"since"`
	Challenges []ChallengeChanges `json:"challenges"`
}

type ChangesSince struct {
	Seq int64      `json:"seq"`
	At  *time.Time `json:"at" doc:"The time of that event, null before the first event of the team"`
}

type ChallengeChanges struct {
	ID        string            `json:"id"`
	FromState *ChallengeState   `json:"from_state" doc:"The state before the changes, null for a challenge added by them"`
	Counts    map[EventType]int `json:"counts" doc:"The number of events of each type"`
	LastEvent Event             `json:"last_event"`
}
