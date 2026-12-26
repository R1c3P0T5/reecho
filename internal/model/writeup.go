package model

import "time"

// Writeup is how the team solved a challenge. Before the first write, its version is 0 and it has no author.
type Writeup struct {
	Version int64      `json:"version" doc:"0 before the first write"`
	Text    string     `json:"text" doc:"Markdown"`
	Actor   *Actor     `json:"actor" doc:"Who wrote this version, null before the first write"`
	At      *time.Time `json:"at" doc:"Null before the first write"`
	// Completed belongs to the current version, so an earlier one has none.
	Completed *WriteupCompletion `json:"completed" doc:"The mark on the current writeup, null while it is not complete"`
}

// WriteupCompletion is the mark of a member that the writeup of a challenge is complete.
type WriteupCompletion struct {
	User UserIdentity `json:"user"`
	At   time.Time    `json:"at"`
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

// WriteupState is the current version of a writeup without its text, and how far it has come.
type WriteupState struct {
	WriteupVersion
	EditedByMember bool               `json:"edited_by_member" doc:"Whether any version, not only the current one, was written without a client"`
	Completed      *WriteupCompletion `json:"completed" doc:"Null while the writeup is not complete"`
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

// WriteupDocument is the collected writeups of the solved challenges of a competition, in parts.
type WriteupDocument struct {
	Contents string           `json:"contents" doc:"Markdown: the title and the table of contents, empty without sections"`
	Sections []WriteupSection `json:"sections"`
}

// WriteupSection is the part of a WriteupDocument with one challenge.
type WriteupSection struct {
	ChallengeID     string            `json:"challenge"`
	Anchor          string            `json:"anchor" doc:"What the table of contents links to"`
	CategoryHeading string            `json:"category_heading" doc:"Markdown, on the first challenge of a category, else empty"`
	Text            string            `json:"text" doc:"Markdown"`
	Pictures        []DocumentPicture `json:"pictures" doc:"The stored pictures that the text shows"`
}

// DocumentPicture is a stored picture that a Markdown text shows.
type DocumentPicture struct {
	Address string `json:"address" doc:"As the text has it, a path on this server"`
	Width   int    `json:"width"`
	Height  int    `json:"height"`
}
