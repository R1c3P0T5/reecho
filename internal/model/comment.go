package model

import "time"

// Comment belongs to the discussion of a challenge, or of one of its findings.
type Comment struct {
	ID string `json:"id"`
	// Finding is nil for a comment on the challenge.
	Finding *int64    `json:"-"`
	Text    string    `json:"text"`
	Actor   Actor     `json:"actor"`
	At      time.Time `json:"at"`
}
