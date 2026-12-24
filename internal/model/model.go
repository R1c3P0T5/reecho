package model

import "time"

type User struct {
	ID                     int64  `json:"id"`
	Name                   string `json:"name"`
	IsAdmin                bool   `json:"is_admin"`
	PasswordChangeRequired bool   `json:"password_change_required"`
}

type UserIdentity struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

// Account is a user as they see themselves.
type Account struct {
	User
	Teams []Membership `json:"teams"`
}

type Membership struct {
	TeamID   int64  `json:"id"`
	TeamName string `json:"name"`
	Role     Role   `json:"role"`
}

type Role string

const (
	RoleCaptain Role = "captain"
	RoleMember  Role = "member"
)

type Team struct {
	ID      int64    `json:"id"`
	Name    string   `json:"name"`
	Members []Member `json:"members"`
}

type Member struct {
	ID        int64         `json:"id"`
	Name      string        `json:"name"`
	Role      Role          `json:"role"`
	InvitedBy *UserIdentity `json:"invited_by" doc:"Null for the creator of the team"`
}

type Invite struct {
	ID        int64        `json:"id"`
	TeamID    int64        `json:"-"`
	Name      string       `json:"name"`
	ExpiresAt time.Time    `json:"expires_at"`
	UsesLeft  int          `json:"uses_left"`
	CreatedBy UserIdentity `json:"created_by"`
}

type InviteLookup struct {
	TeamName  string    `json:"team_name"`
	ExpiresAt time.Time `json:"expires_at"`
}

type Competition struct {
	ID       int64      `json:"id"`
	TeamID   int64      `json:"team_id"`
	Name     string     `json:"name"`
	StartsAt *time.Time `json:"starts_at"`
	EndsAt   *time.Time `json:"ends_at"`
}
