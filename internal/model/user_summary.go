package model

import "time"

// UserSummary is what a system administrator sees of an account.
type UserSummary struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	IsAdmin  bool    `json:"is_admin"`
	Disabled bool    `json:"disabled"`
	Picture  *string `json:"picture" doc:"sha256 of the profile picture, or null"`
	// Teams and OnlyCaptainOf hold names only.
	Teams         []string      `json:"teams" nullable:"false"`
	OnlyCaptainOf []string      `json:"only_captain_of" nullable:"false"`
	InvitedBy     *UserIdentity `json:"invited_by" doc:"Null unless an invite created the account"`
	CreatedAt     *time.Time    `json:"created_at" doc:"Null when no event tells"`
	LastLoginAt   *time.Time    `json:"last_login_at" doc:"Null when the account has never logged in"`
}

type ResetLinkLookup struct {
	Name      string    `json:"name"`
	ExpiresAt time.Time `json:"expires_at"`
}
