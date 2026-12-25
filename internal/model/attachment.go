package model

import "time"

type AttachmentSource string

const (
	// SourceChallenge is a file from the organizers, and part of the challenge.
	SourceChallenge AttachmentSource = "challenge"
	// SourceTeam is a file that the team made while it worked on the challenge.
	SourceTeam AttachmentSource = "team"
)

// Attachment is a file of a challenge with every version of its content.
type Attachment struct {
	ID          string              `json:"id"`
	ChallengeID string              `json:"-"`
	Source      AttachmentSource    `json:"source" enum:"challenge,team"`
	Name        string              `json:"name"`
	Versions    []AttachmentVersion `json:"versions" doc:"Oldest first. The last one is the current content"`
}

type AttachmentVersion struct {
	Version int64     `json:"version"`
	SHA256  string    `json:"sha256" doc:"In hexadecimal"`
	Size    int64     `json:"size" doc:"In bytes"`
	Actor   Actor     `json:"actor"`
	At      time.Time `json:"at"`
}

// Current is the newest version.
func (a Attachment) Current() AttachmentVersion { return a.Versions[len(a.Versions)-1] }
