package model

import "time"

type ChallengeState string

const (
	StateOpen   ChallengeState = "open"
	StateDoing  ChallengeState = "doing"
	StateStuck  ChallengeState = "stuck"
	StateReview ChallengeState = "review"
	StateSolved ChallengeState = "solved"
	StateClosed ChallengeState = "closed"
)

// ChallengeSummary is what a list of challenges shows.
type ChallengeSummary struct {
	ID         string         `json:"id"`
	Name       string         `json:"name"`
	Category   string         `json:"category"`
	Points     *int64         `json:"points"`
	Connection string         `json:"connection"`
	State      ChallengeState `json:"state"`
	StateSince time.Time      `json:"state_since"`
	StateNote  string         `json:"state_note"`
	Assignees  []string       `json:"assignees"`
	// Claims holds the active claims in a list of challenges, and every claim in a Challenge.
	Claims           []Claim    `json:"claims"`
	LastClaimEndedAt *time.Time `json:"last_claim_ended_at" doc:"Null when no claim has ended"`
	LastChangeAt     time.Time  `json:"last_change_at"`
}

type Board struct {
	Cursor      int64            `json:"cursor"`
	Competition BoardCompetition `json:"competition"`
	Challenges  []BoardChallenge `json:"challenges"`
}

type BoardChallenge struct {
	ChallengeSummary
	Findings    FindingCounts `json:"findings"`
	LastFinding *FindingTitle `json:"last_finding" doc:"The newest finding that is not closed, null when there is none"`
	Flags       FlagCounts    `json:"flags"`
}

type BoardCompetition struct {
	ID       string     `json:"id"`
	TeamID   string     `json:"team"`
	Handle   string     `json:"handle"`
	Name     string     `json:"name"`
	StartsAt *time.Time `json:"starts_at"`
	EndsAt   *time.Time `json:"ends_at"`
}

// Challenge has a version that changes with the name, category, description and connection, but not with the points.
type Challenge struct {
	ChallengeSummary
	TeamID        string    `json:"-"`
	CompetitionID string    `json:"competition"`
	Description   string    `json:"description"`
	Findings      []Finding `json:"findings"`
	Comments      []Comment `json:"comments" doc:"Those on the challenge itself, oldest first"`
	Flags         []Flag    `json:"flags" doc:"Without their text, oldest first"`
	Version       int64     `json:"version"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// ChallengeEdit changes only the fields that are not nil.
type ChallengeEdit struct {
	// Version is the one that the edit is based on.
	Version     int64
	Name        *string
	Category    *string
	Description *string
	Connection  *string
	// A pointer to nil clears the points.
	Points **int64
}
