package model

import "time"

// CTFtimeEvent is what a competition can take over from an event. Empty text and null stand for unknown.
type CTFtimeEvent struct {
	Number      int64             `json:"number"`
	HasLogo     bool              `json:"has_logo"`
	Name        string            `json:"name"`
	StartsAt    *time.Time        `json:"starts_at"`
	EndsAt      *time.Time        `json:"ends_at"`
	Format      CompetitionFormat `json:"format"`
	Website     string            `json:"website"`
	CTFtimeURL  string            `json:"ctftime_url"`
	Weight      *float64          `json:"weight"`
	Description string            `json:"description"`
}

// ListedCTFtimeEvent is what helps to choose an event.
type ListedCTFtimeEvent struct {
	Number   int64             `json:"number"`
	Name     string            `json:"name"`
	StartsAt time.Time         `json:"starts_at"`
	EndsAt   time.Time         `json:"ends_at"`
	Format   CompetitionFormat `json:"format"`
	Weight   *float64          `json:"weight"`
	Onsite   bool              `json:"onsite"`
	HasLogo  bool              `json:"has_logo"`
	// Location is the place of an event on site, empty while unknown.
	Location   string   `json:"location"`
	Organizers []string `json:"organizers" nullable:"false"`
	// Teams counts those that registered on CTFtime.
	Teams *int64 `json:"teams"`
	// Competition is the one of the team that links to the event.
	Competition *LinkedCompetition `json:"competition,omitempty"`
}

type LinkedCompetition struct {
	ID     string `json:"id"`
	Handle string `json:"handle"`
}
