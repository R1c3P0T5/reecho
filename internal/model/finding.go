package model

import "time"

type FindingStatus string

const (
	FindingOpen FindingStatus = "open"
)

// Finding is something that the team learned about a challenge. Its number is unique within the challenge.
type Finding struct {
	Number       int64          `json:"number"`
	Title        string         `json:"title"`
	Body         string         `json:"body"`
	BasedOn      []int64        `json:"based_on" doc:"The numbers of the earlier findings that it builds on"`
	Actor        Actor          `json:"actor"`
	At           time.Time      `json:"at"`
	Status       FindingStatus  `json:"status"`
	Version      int64          `json:"version"`
	LastEdit     *FindingEditor `json:"last_edit" doc:"Null when nobody has edited it"`
	BeforeUpdate bool           `json:"before_update" doc:"True when the challenge changed after the finding was added and the finding is not closed"`
}

type FindingEditor struct {
	Actor Actor     `json:"actor"`
	At    time.Time `json:"at"`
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
