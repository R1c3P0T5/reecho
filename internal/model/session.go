package model

import "time"

// Session is one login of a user. Its token is not part of it.
type Session struct {
	ID      string `json:"id"`
	Current bool   `json:"current" doc:"True for the session of the request"`
	Browser string `json:"browser" doc:"Read from the User-Agent at login, empty when unrecognized"`
	System  string `json:"system" doc:"Operating system, read from the User-Agent at login, empty when unrecognized"`
	// Address is set at login only.
	Address    *string    `json:"address" doc:"Of the client at login, null when unknown"`
	CreatedAt  time.Time  `json:"created_at"`
	LastUsedAt *time.Time `json:"last_used_at" doc:"To within a minute, null when unknown"`
}
