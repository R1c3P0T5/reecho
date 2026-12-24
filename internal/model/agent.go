package model

import "time"

// Agent acts for its owner in one team with a token.
type Agent struct {
	ID            string       `json:"id"`
	TeamID        string       `json:"-"`
	Owner         UserIdentity `json:"owner"`
	Name          string       `json:"name"`
	ReadOnly      bool         `json:"read_only"`
	CompetitionID *string      `json:"competition" doc:"The only competition that the token reaches, null for every one"`
	CreatedAt     time.Time    `json:"created_at"`
	ExpiresAt     *time.Time   `json:"expires_at" doc:"Null when it does not expire"`
	LastUsedAt    *time.Time   `json:"last_used_at" doc:"Accurate to a minute, null before the first use"`
	Revoked       bool         `json:"-"`
}
