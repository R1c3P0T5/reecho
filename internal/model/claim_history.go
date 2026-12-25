package model

import "time"

// ClaimHistory is who claimed what in a competition and when each of them last acted there.
type ClaimHistory struct {
	Cursor int64         `json:"cursor"`
	Claims []ClaimRecord `json:"claims"`
	Actors []ClaimActor  `json:"actors"`
}

type ClaimRecord struct {
	ID          string          `json:"id"`
	ChallengeID string          `json:"challenge"`
	UserID      string          `json:"user" doc:"The user of the actor, which is in actors"`
	ClientID    *string         `json:"client" doc:"The client of the actor, null when the user claimed"`
	Note        string          `json:"note"`
	Finding     *int64          `json:"finding"`
	Minutes     int64           `json:"minutes"`
	StartedAt   time.Time       `json:"started_at"`
	ExpiresAt   time.Time       `json:"expires_at"`
	EndedAt     *time.Time      `json:"ended_at" doc:"Null while the claim is active"`
	EndReason   *ClaimEndReason `json:"end_reason" enum:"released,expired,solved,closed,left"`
	Result      string          `json:"result"`
}

// ClaimActor is a member of the team, a client that can write there, or one of the past with a claim among those listed.
type ClaimActor struct {
	Actor       Actor      `json:"actor"`
	LastEventAt *time.Time `json:"last_event_at" doc:"Their last write in the competition, null when there is none"`
}
