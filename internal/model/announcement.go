package model

import "time"

// Announcement is what the organizers told every team, about any number of challenges.
type Announcement struct {
	ID            string    `json:"id"`
	CompetitionID string    `json:"competition"`
	Title         string    `json:"title" doc:"One line, can be empty"`
	Text          string    `json:"text" doc:"Markdown"`
	ChallengeIDs  []string  `json:"challenges" doc:"The challenges that it is about"`
	Actor         Actor     `json:"actor"`
	PublishedAt   time.Time `json:"published_at" doc:"When a member added it here"`
	Version       int64     `json:"version"`
}

// AnnouncementEdit changes only the fields that are not nil.
type AnnouncementEdit struct {
	// Version is the one that the edit is based on.
	Version      int64
	Title        *string
	Text         *string
	ChallengeIDs *[]string
}
