package model

import "time"

// CTFtimeEvent is what a competition can take over from an event. Empty text and null stand for unknown.
type CTFtimeEvent struct {
	Name        string            `json:"name"`
	StartsAt    *time.Time        `json:"starts_at"`
	EndsAt      *time.Time        `json:"ends_at"`
	Format      CompetitionFormat `json:"format"`
	Website     string            `json:"website"`
	CTFtimeURL  string            `json:"ctftime_url"`
	Weight      *float64          `json:"weight"`
	Description string            `json:"description"`
}
