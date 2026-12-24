package model

import "time"

type User struct {
	ID                     string `json:"id"`
	Name                   string `json:"name"`
	IsAdmin                bool   `json:"is_admin"`
	PasswordChangeRequired bool   `json:"password_change_required"`
}

type UserIdentity struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Account is a user as they see themselves.
type Account struct {
	User
	Teams []Membership `json:"teams"`
}

type Membership struct {
	TeamID     string `json:"id"`
	TeamHandle string `json:"handle"`
	TeamName   string `json:"name"`
	Role       Role   `json:"role"`
}

type Role string

const (
	RoleCaptain Role = "captain"
	RoleMember  Role = "member"
)

type Team struct {
	ID      string   `json:"id"`
	Handle  string   `json:"handle"`
	Name    string   `json:"name"`
	Members []Member `json:"members"`
}

// TeamEdit changes only the fields that are not nil.
type TeamEdit struct {
	Handle *string
	Name   *string
}

type Member struct {
	ID        string        `json:"id"`
	Name      string        `json:"name"`
	Role      Role          `json:"role"`
	InvitedBy *UserIdentity `json:"invited_by" doc:"Null for the creator of the team"`
}

type Invite struct {
	ID        string       `json:"id"`
	TeamID    string       `json:"-"`
	Name      string       `json:"name"`
	ExpiresAt time.Time    `json:"expires_at"`
	UsesLeft  int          `json:"uses_left"`
	CreatedBy UserIdentity `json:"created_by"`
}

type InviteLookup struct {
	TeamName  string    `json:"team_name"`
	ExpiresAt time.Time `json:"expires_at"`
}

// CompetitionSummary is what a list of competitions shows.
type CompetitionSummary struct {
	ID       string     `json:"id"`
	TeamID   string     `json:"team_id"`
	Handle   string     `json:"handle"`
	Name     string     `json:"name"`
	StartsAt *time.Time `json:"starts_at"`
	EndsAt   *time.Time `json:"ends_at"`
	Solved   int        `json:"solved"`
	Total    int        `json:"total"`
}

type Competition struct {
	CompetitionSummary
}

// CompetitionEdit changes the handle only if it is not nil, and always the rest.
type CompetitionEdit struct {
	Handle   *string
	Name     string
	StartsAt *time.Time
	EndsAt   *time.Time
}
