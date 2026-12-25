package model

import (
	"cmp"
	"strings"
	"time"

	"github.com/R1c3P0T5/reecho/internal/raster"
)

type ChallengeState string

const (
	StateOpen   ChallengeState = "open"
	StateDoing  ChallengeState = "doing"
	StateStuck  ChallengeState = "stuck"
	StateReview ChallengeState = "review"
	StateSolved ChallengeState = "solved"
	StateClosed ChallengeState = "closed"
)

// Manager owns the name, category, author, points, description, connection, hints and files of a challenge.
type Manager string

const (
	ManagedByTeam     Manager = "team"
	ManagedByPlatform Manager = "platform"
)

// ChallengeSummary is what a list of challenges shows.
type ChallengeSummary struct {
	ID         string         `json:"id"`
	Name       string         `json:"name"`
	Category   string         `json:"category"`
	Points     *int64         `json:"points"`
	Connection string         `json:"connection"`
	State      ChallengeState `json:"state"`
	StateSince time.Time      `json:"state_since"`
	StateNote  string         `json:"state_note"`
	// Claims holds the active claims in a list of challenges, and every claim in a Challenge.
	Claims             []Claim    `json:"claims"`
	LastClaimEndedAt   *time.Time `json:"last_claim_ended_at" doc:"Null when no claim has ended"`
	LastChangeAt       time.Time  `json:"last_change_at"`
	ManagedBy          Manager    `json:"managed_by" enum:"team,platform"`
	CTFdID             *string    `json:"external_id" doc:"Null for a challenge that the team manages"`
	Locked             bool       `json:"locked" doc:"CTFd lists the challenge and shows the rest only after its prerequisites are solved"`
	SolvedOnCTFd       bool       `json:"solved_on_platform"`
	MissingOnCTFdSince *time.Time `json:"missing_on_platform_since" doc:"Since when CTFd no longer lists the challenge: deleted, hidden or behind a new prerequisite"`
}

type Board struct {
	Cursor      int64            `json:"cursor"`
	Competition BoardCompetition `json:"competition"`
	Challenges  []BoardChallenge `json:"challenges"`
}

type BoardChallenge struct {
	ChallengeSummary
	Findings    FindingCounts `json:"findings"`
	LastFinding *FindingTitle `json:"last_finding" doc:"The newest finding that is not closed, null when there is none"`
	Flags       FlagCounts    `json:"flags"`
	Writeup     *WriteupState `json:"writeup" doc:"Null before the first write"`
	Solver      *Solver       `json:"solver" doc:"Who solved the challenge, null before it is solved and when nobody is known"`
	SolvedAt    *time.Time    `json:"solved_at" doc:"When CTFd says it was solved, else when a member or client moved it to solved. Null before it is solved, and when a sync found it solved and CTFd gave no time"`
	// WriteupAuthor is nil for an unsolved challenge too.
	WriteupAuthor *WriteupAuthor `json:"writeup_author" doc:"Who writes the writeup, null for nobody and before the challenge is solved"`
	LastWorker    *LastWorker    `json:"last_worker" doc:"Whose claim ended last, null while a claim is active or when there never was one"`
	// ExpiredClaimants holds user IDs.
	ExpiredClaimants []string `json:"expired_claimants" doc:"Members whose last claim here, own or of a client, expired"`
}

// Solver is a member of the team, or only the name of someone who is not one.
type Solver struct {
	ID   string `json:"id,omitempty" doc:"The user ID, absent for a CTFd account without a member and for a user who left the team"`
	Name string `json:"name"`
}

type LastWorker struct {
	Actor   Actor     `json:"actor"`
	EndedAt time.Time `json:"ended_at"`
}

type BoardCompetition struct {
	ID         string     `json:"id"`
	TeamID     string     `json:"team"`
	Handle     string     `json:"handle"`
	Name       string     `json:"name"`
	StartsAt   *time.Time `json:"starts_at"`
	EndsAt     *time.Time `json:"ends_at"`
	FlagFormat string     `json:"flag_format" doc:"Text for people, not a pattern"`
	// CTFdSyncFailing is never true for an API token, which may not read the connection.
	CTFdSyncFailing bool `json:"platform_sync_failing,omitempty" doc:"The syncs with CTFd fail"`
}

// ChallengePicture is a picture of the description or a hint that the server holds a copy of.
type ChallengePicture struct {
	Address string        `json:"address" doc:"As the text has it"`
	SHA256  string        `json:"sha256" doc:"Names the picture in its route"`
	Format  raster.Format `json:"-"`
	Width   int           `json:"width"`
	Height  int           `json:"height"`
}

// Challenge has a version that changes with the name, category, author, description, connection, hints and files,
// but not with the points.
type Challenge struct {
	ChallengeSummary
	TeamID string `json:"-"`
	// PreviousCTFdURL is the address of the CTFd that managed the challenge until its connection went, or empty.
	PreviousCTFdURL string `json:"-"`
	// PreviousCTFdID is the ID that the challenge had there. No two challenges of a competition have the same.
	PreviousCTFdID *string `json:"-"`
	// SolvedOnPreviousCTFd is what that CTFd last reported.
	SolvedOnPreviousCTFd bool         `json:"-"`
	CompetitionID        string       `json:"competition"`
	Author               string       `json:"author" doc:"Who wrote the challenge, empty when unknown"`
	Description          string       `json:"description"`
	Findings             []Finding    `json:"findings"`
	Comments             []Comment    `json:"comments" doc:"Those on the challenge itself, oldest first"`
	Flags                []Flag       `json:"flags" doc:"Without their text, oldest first"`
	Hints                []Hint       `json:"hints"`
	Attachments          []Attachment `json:"attachments" doc:"The files from the organizers first"`
	// Pictures also holds those that only an earlier version of the text has.
	Pictures      []ChallengePicture `json:"pictures" doc:"The stored pictures of the description and hints"`
	Announcements []Announcement     `json:"announcements" doc:"Those about the challenge, newest first"`
	// Writeup leaves out the text, which only a Writeup holds.
	Writeup   *WriteupState `json:"writeup" doc:"The current version of the writeup without its text, null before the first write"`
	Version   int64         `json:"version"`
	UpdatedAt time.Time     `json:"updated_at"`
	// ContentVersion and ContentUpdatedAt pass over a version that changed neither the description nor the files.
	ContentVersion   int64      `json:"content_version" doc:"The last version that changed the description or files, 1 when none did"`
	ContentUpdatedAt *time.Time `json:"content_updated_at" doc:"When that version was made, null when none did"`
}

// ChallengeVersion tells who changed which fields of a challenge, and when, without the content.
type ChallengeVersion struct {
	Version int64     `json:"version"`
	Changed []string  `json:"changed" doc:"name, category, author, description, connection, hints, files, or file: with the name of one file. Empty for the first version"`
	Actor   Actor     `json:"actor"`
	At      time.Time `json:"at"`
}

// ChallengeRevision is a version of a challenge with its content.
type ChallengeRevision struct {
	ChallengeVersion
	Name        string         `json:"name"`
	Category    string         `json:"category"`
	Author      string         `json:"author"`
	Description string         `json:"description"`
	Connection  string         `json:"connection"`
	Hints       []Hint         `json:"hints" doc:"A hint has content when the team had unlocked it while this was the current version"`
	Files       []RevisionFile `json:"files" doc:"The files from the organizers at the time, by name"`
}

// RevisionFile is a file from the organizers as a version of a challenge had it.
type RevisionFile struct {
	AttachmentID string `json:"attachment"`
	Name         string `json:"name"`
	// The version, hash and size are nil for a file that was listed and not stored.
	Version *int64  `json:"version" doc:"The version of the attachment, which can be downloaded. Null when the content was not stored at the time"`
	SHA256  *string `json:"sha256" doc:"In hexadecimal"`
	Size    *int64  `json:"size" doc:"In bytes"`
}

// Hint is a hint on CTFd.
type Hint struct {
	ID      string  `json:"id"`
	Title   string  `json:"title"`
	Cost    int64   `json:"cost"`
	Content *string `json:"content" doc:"Null until the account of the connection unlocks the hint on CTFd or the CTF ends"`
}

// CompareExternalIDs orders IDs of a platform by length first, which keeps numbers in their order.
func CompareExternalIDs(a, b string) int {
	return cmp.Or(cmp.Compare(len(a), len(b)), strings.Compare(a, b))
}

// ChallengeEdit changes only the fields that are not nil.
type ChallengeEdit struct {
	// Version is the one that the edit is based on.
	Version     int64
	Name        *string
	Category    *string
	Author      *string
	Description *string
	Connection  *string
	// A pointer to nil clears the points.
	Points **int64
}
