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
