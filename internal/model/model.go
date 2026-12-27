package model

import "time"

type User struct {
	ID                     string `json:"id"`
	Name                   string `json:"name"`
	IsAdmin                bool   `json:"is_admin"`
	PasswordChangeRequired bool   `json:"password_change_required"`
	// Disabled stays out of responses: a disabled account has no requests of its own.
	Disabled bool `json:"-"`
}

type UserIdentity struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Specialty is the key of a kind of challenge that a user is good at.
type Specialty string

// Specialties are every key, in the order in which the keys of a user are kept.
var Specialties = []Specialty{
	"web", "pwn", "rev", "crypto", "forensics", "osint",
	"misc", "blockchain", "hardware", "mobile", "ai", "programming",
}

// Profile is what a user says about themselves, the same in every team.
type Profile struct {
	// Links are http or https URLs that the user typed. Nothing shows that they are theirs.
	Links []string `json:"links" nullable:"false"`
	// Discord is a Discord user name without the @, or empty. Nothing shows that it is theirs.
	Discord     string      `json:"discord"`
	Specialties []Specialty `json:"specialties" nullable:"false"`
	// Bio is one line of plain text, or empty.
	Bio string `json:"bio"`
}

// Account is a user as they see themselves.
type Account struct {
	User
	Profile
	Picture *string      `json:"picture" doc:"sha256 of the profile picture, which names it in its route, or null"`
	Teams   []Membership `json:"teams"`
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
	// ClaimMinutes is how long a claim lasts without a write, unless it was given its own minutes.
	ClaimMinutes int64 `json:"claim_minutes"`
}

// TeamEdit changes only the fields that are not nil.
type TeamEdit struct {
	Handle       *string
	Name         *string
	ClaimMinutes *int64
}

type Member struct {
	ID        string        `json:"id"`
	Name      string        `json:"name"`
	Role      Role          `json:"role"`
	InvitedBy *UserIdentity `json:"invited_by" doc:"Null for the creator of the team"`
	Picture   *string       `json:"picture" doc:"sha256 of the profile picture, which names it in its route, or null"`
	Profile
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
	ID       string            `json:"id"`
	TeamID   string            `json:"team"`
	Handle   string            `json:"handle"`
	Name     string            `json:"name"`
	StartsAt *time.Time        `json:"starts_at"`
	EndsAt   *time.Time        `json:"ends_at"`
	Format   CompetitionFormat `json:"format" doc:"jeopardy, attack_defense, other, or empty while unknown"`
	Solved   int               `json:"solved"`
	Total    int               `json:"total"`
	Version  int64             `json:"version"`
	Logo     *string           `json:"logo" doc:"sha256 of the logo, which names it in its route, or null"`
}

// ListedCompetition is a competition in the list of those of a team.
type ListedCompetition struct {
	CompetitionSummary
	CompetitionProgress
}

// CompetitionProgress counts the challenges as the board shows them.
type CompetitionProgress struct {
	States             StateCounts `json:"states"`
	Points             PointTotals `json:"points"`
	ToReview           int         `json:"to_review" doc:"Neither solved nor closed, and in review or with an unsubmitted flag"`
	WriteupsIncomplete int         `json:"writeups_incomplete" doc:"Solved without a complete writeup"`
}

type StateCounts struct {
	Open   int `json:"open"`
	Doing  int `json:"doing"`
	Stuck  int `json:"stuck"`
	Review int `json:"review"`
	Solved int `json:"solved"`
	Closed int `json:"closed"`
}

// PointTotals leaves out closed challenges and counts a challenge without points as 0.
type PointTotals struct {
	Solved int64 `json:"solved"`
	Total  int64 `json:"total"`
}

// Competition has a version that changes with every edit.
type Competition struct {
	CompetitionSummary
	Website     string            `json:"website"`
	CTFtimeURL  string            `json:"ctftime_url" doc:"https://ctftime.org/event/<number>/ or empty"`
	Weight      *float64          `json:"weight" doc:"The rating weight on CTFtime, with at most two decimals"`
	FlagFormat  string            `json:"flag_format" doc:"Text for people, not a pattern"`
	TeamSize    *int64            `json:"team_size" doc:"The most members of a team, or null without a limit"`
	Links       []CompetitionLink `json:"links"`
	Description string            `json:"description"`
}

type CompetitionFormat string

const (
	FormatJeopardy      CompetitionFormat = "jeopardy"
	FormatAttackDefense CompetitionFormat = "attack_defense"
	FormatOther         CompetitionFormat = "other"
)

type CompetitionLink struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

// CompetitionEdit always changes the name and the times, and the other fields only if they are not nil.
type CompetitionEdit struct {
	// Version is the one that the edit is based on.
	Version  int64
	Name     string
	StartsAt *time.Time
	EndsAt   *time.Time

	Handle     *string
	Format     *CompetitionFormat
	Website    *string
	CTFtimeURL *string
	// A pointer to nil clears the weight or the team size.
	Weight      **float64
	TeamSize    **int64
	FlagFormat  *string
	Links       *[]CompetitionLink
	Description *string
}
