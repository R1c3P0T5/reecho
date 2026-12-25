package model

import "time"

// Comment belongs to the discussion of a challenge, or of one of its findings.
type Comment struct {
	ID string `json:"id"`
	// Finding is nil for a comment on the challenge.
	Finding   *int64    `json:"-"`
	Text      string    `json:"text"`
	Mentioned []string  `json:"mentioned" doc:"The IDs of the members that the text named when it was written. Some may have left the team"`
	Actor     Actor     `json:"actor"`
	At        time.Time `json:"at"`
}
