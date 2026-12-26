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
	PublishedAt   time.Time `json:"published_at" doc:"When the organizers published it on the platform, or when a member added it here"`
	Version       int64     `json:"version"`
	ManagedBy     Manager   `json:"managed_by" enum:"team,platform" doc:"Only a sync changes the text of one that the platform manages, and nobody can delete it. Members can change its challenges"`
	ExternalID    *string   `json:"external_id" doc:"Its ID on the platform that the text comes from, or null for a text of a member. The text can hold HTML then"`
	// WithdrawnAt is when a sync no longer found it.
	WithdrawnAt *time.Time `json:"withdrawn_at" doc:"When a sync found that the organizers have deleted it, or null"`
	Truncated   bool       `json:"truncated" doc:"The text or the title on the platform is longer"`
	// ExternalAt is the time that the platform gives it, or nil without one.
	ExternalAt *time.Time `json:"-"`
	// PlatformURL is where ExternalID counts, and empty without one.
	PlatformURL string `json:"-"`
	// LinksCorrected is true once a member has changed the challenges, which a sync then leaves alone.
	LinksCorrected bool `json:"-"`
}

// AnnouncementEdit changes only the fields that are not nil.
type AnnouncementEdit struct {
	// Version is the one that the edit is based on.
	Version      int64
	Title        *string
	Text         *string
	ChallengeIDs *[]string
}
