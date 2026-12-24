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
	ID            string          `json:"id"`
	TeamID        string          `json:"-"`
	CompetitionID string          `json:"-"`
	ChallengeID   string          `json:"-"`
	Actor         Actor           `json:"actor"`
	Note          string          `json:"note"`
	Minutes       int64           `json:"minutes" doc:"The time that a renewal gives"`
	StartedAt     time.Time       `json:"started_at"`
	ExpiresAt     time.Time       `json:"expires_at"`
	EndedAt       *time.Time      `json:"ended_at" doc:"Null while the claim is active"`
	EndReason     *ClaimEndReason `json:"end_reason" enum:"released,expired,solved,closed,left"`
	Result        string          `json:"result" doc:"What the actor reported on release"`
}

// ClaimedWork is a claim with the active claims of the others on the same challenge.
type ClaimedWork struct {
	Claim       Claim   `json:"claim"`
	OtherClaims []Claim `json:"other_claims"`
}
