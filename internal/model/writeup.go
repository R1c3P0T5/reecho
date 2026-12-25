package model

import "time"

// Writeup is how the team solved a challenge. Before the first write, its version is 0 and it has no author.
type Writeup struct {
	Version int64      `json:"version" doc:"0 before the first write"`
	Text    string     `json:"text" doc:"Markdown"`
	Actor   *Actor     `json:"actor" doc:"Who wrote this version, null before the first write"`
	At      *time.Time `json:"at" doc:"Null before the first write"`
}

// WriteupVersion tells who wrote a version of a writeup, and when, without its text.
type WriteupVersion struct {
	Version int64     `json:"version"`
	Actor   Actor     `json:"actor"`
	At      time.Time `json:"at"`
}

// WriteupAuthor is who writes the writeup of a solved challenge. It does not limit who can.
type WriteupAuthor struct {
	UserIdentity
	IsNamed bool `json:"is_named" doc:"Whether a member named them, instead of the default, who solved the challenge"`
}

// WriteupState is the current version of a writeup without its text, and whether a member had a part in it.
type WriteupState struct {
	WriteupVersion
	EditedByMember bool `json:"edited_by_member" doc:"Whether any version, not only the current one, was written without a client"`
}

// WriteupDue is a solved challenge without a writeup, in the list of those that its writeup author is to write.
type WriteupDue struct {
	Competition CompetitionOfWriteup `json:"competition"`
	Challenge   ChallengeOfWriteup   `json:"challenge"`
}

type CompetitionOfWriteup struct {
	ID     string `json:"id"`
	TeamID string `json:"team"`
	Name   string `json:"name"`
}

type ChallengeOfWriteup struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Points *int64 `json:"points" doc:"Null while unknown"`
}
