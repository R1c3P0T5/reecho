package model

import "time"

type FindingStatus string

const (
	FindingOpen      FindingStatus = "open"
	FindingConfirmed FindingStatus = "confirmed"
	FindingClosed    FindingStatus = "closed"
)

type CloseReason string

const (
	ReasonDeadEnd   CloseReason = "dead_end"
	ReasonInvalid   CloseReason = "invalid"
	ReasonDuplicate CloseReason = "duplicate"
)

// Finding is something that the team learned about a challenge. Its number is unique within the challenge.
type Finding struct {
	Number           int64          `json:"number"`
	Title            string         `json:"title"`
	Body             string         `json:"body"`
	BasedOn          []int64        `json:"based_on" doc:"The numbers of the earlier findings that it builds on"`
	Actor            Actor          `json:"actor"`
	At               time.Time      `json:"at"`
	Status           FindingStatus  `json:"status"`
	Version          int64          `json:"version"`
	LastEdit         *FindingEditor `json:"last_edit" doc:"Null when nobody has edited it"`
	Verdicts         []Verdict      `json:"verdicts" doc:"Oldest first. The last one that is not undone gave the finding its status"`
	Comments         []Comment      `json:"comments" doc:"Oldest first"`
	ChallengeVersion int64          `json:"challenge_version" doc:"The version of the challenge that the finding was written for"`
	BeforeUpdate     bool           `json:"before_update" doc:"True when the description or files of the challenge changed after the finding was added or last confirmed, and the finding is not closed"`
	Overturned       bool           `json:"overturned" doc:"True when the finding was confirmed once, by a verdict that is not undone, and is not any more. What builds on it needs another look"`
}

type FindingEditor struct {
	Actor Actor     `json:"actor"`
	At    time.Time `json:"at"`
}

// Verdict is a change of the status of a finding, with the reason for it.
type Verdict struct {
	Finding     int64         `json:"-"`
	Version     int64         `json:"version" doc:"The version that the verdict gave the finding, which names the verdict"`
	Status      FindingStatus `json:"status"`
	Reason      *CloseReason  `json:"reason" enum:"dead_end,invalid,duplicate" doc:"Null unless the verdict closed the finding"`
	DuplicateOf *int64        `json:"duplicate_of" doc:"The number of the original finding of a duplicate"`
	Note        string        `json:"note"`
	Actor       Actor         `json:"actor"`
	At          time.Time     `json:"at"`
	UndoneAt    *time.Time    `json:"undone_at" doc:"Null unless its actor took the verdict back, after which it counts for nothing"`
}

type FindingCounts struct {
	Open      int `json:"open"`
	Confirmed int `json:"confirmed"`
	Closed    int `json:"closed"`
}

type FindingTitle struct {
	Number int64  `json:"number"`
	Title  string `json:"title"`
}

type FindingHeadline struct {
	FindingTitle
	// CloseReason is nil when the finding is not closed.
	CloseReason *CloseReason
	// VerdictNote is the note of the last verdict that holds, and nil before the first one.
	VerdictNote *string
}

// DeadEnd is a finding that was tried and does not work.
type DeadEnd struct {
	FindingTitle
	Note string `json:"note" doc:"The note of the verdict that closed it"`
}

// FindingEdit changes only the fields that are not nil.
type FindingEdit struct {
	// Version is the one that the edit is based on.
	Version int64
	Title   *string
	Body    *string
	BasedOn []int64
}

// FindingRevision is the content that an edit replaced.
type FindingRevision struct {
	Version  int64         `json:"version"`
	Title    string        `json:"title"`
	Body     string        `json:"body"`
	BasedOn  []int64       `json:"based_on"`
	Replaced FindingEditor `json:"replaced" doc:"The edit that replaced this version"`
}
