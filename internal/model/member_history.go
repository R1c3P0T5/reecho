package model

// MemberHistory holds the competitions of a team in which a member took part, newest first.
type MemberHistory struct {
	Competitions []MemberCompetition `json:"competitions"`
}

// MemberCompetition is what a member did in a competition. Both lists are empty after claims alone.
type MemberCompetition struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	// The latest first.
	Solved   []MemberSolve   `json:"solved" doc:"The challenges that the member solved"`
	Writeups []MemberWriteup `json:"writeups" doc:"Those of which the member is the writer"`
}

type MemberSolve struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Category string `json:"category"`
	Points   *int64 `json:"points" doc:"Null while unknown"`
}

type MemberWriteup struct {
	ChallengeID string          `json:"challenge"`
	Name        string          `json:"name" doc:"The name of the challenge"`
	State       WriteupProgress `json:"state" enum:"not_written,in_progress,complete"`
}

// WriteupProgress is how far a writeup has come.
type WriteupProgress string

const (
	WriteupNotWritten WriteupProgress = "not_written"
	WriteupInProgress WriteupProgress = "in_progress"
	WriteupComplete   WriteupProgress = "complete"
)
