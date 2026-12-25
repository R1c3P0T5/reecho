package model

import "time"

type ClaimEndReason string

const (
	ClaimReleased ClaimEndReason = "released"
	ClaimExpired  ClaimEndReason = "expired"
	ClaimLeft     ClaimEndReason = "left"
)

// Claim says that its actor is working on the challenge until it expires or ends.
type Claim struct {
	ID            string    `json:"id"`
	TeamID        string    `json:"-"`
	CompetitionID string    `json:"-"`
	ChallengeID   string    `json:"-"`
	Actor         Actor     `json:"actor"`
	Note          string    `json:"note"`
	Finding       *int64    `json:"finding" doc:"The number of the finding that the work is about, null for the challenge as a whole"`
	Minutes       int64     `json:"minutes" doc:"The time that a renewal gives"`
	StartedAt     time.Time `json:"started_at"`
	ExpiresAt     time.Time `json:"expires_at"`
	// OwnMinutes is set when the claim was given its minutes, which then stay.
	OwnMinutes bool            `json:"-"`
	EndedAt    *time.Time      `json:"ended_at" doc:"Null while the claim is active"`
	EndReason  *ClaimEndReason `json:"end_reason" enum:"released,expired,solved,closed,left"`
	Result     string          `json:"result" doc:"What the actor reported on release"`
}

// ClaimedWork is a claim with what to know before the work: the active claims of the others and the dead ends.
type ClaimedWork struct {
	Claim       Claim     `json:"claim"`
	OtherClaims []Claim   `json:"other_claims"`
	DeadEnds    []DeadEnd `json:"dead_ends" doc:"What was tried on the challenge and does not work"`
}

// TeamClaim is an active claim in the list of those of a team.
type TeamClaim struct {
	Competition string        `json:"competition"`
	Challenge   ChallengeName `json:"challenge"`
	Actor       Actor         `json:"actor"`
	ExpiresAt   time.Time     `json:"expires_at"`
}

type ChallengeName struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}
