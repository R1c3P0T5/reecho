package model

import "time"

type FlagStatus string

const (
	FlagUnsubmitted FlagStatus = "unsubmitted"
	FlagAccepted    FlagStatus = "accepted"
	FlagRejected    FlagStatus = "rejected"
)

// Flag leaves out the text, which only a FlagWithText holds.
type Flag struct {
	ID                string        `json:"id"`
	ChallengeID       string        `json:"-"`
	BasedOn           []int64       `json:"based_on" doc:"The numbers of the findings that it builds on"`
	Actor             Actor         `json:"actor"`
	At                time.Time     `json:"at"`
	Status            FlagStatus    `json:"status" enum:"unsubmitted,accepted,rejected"`
	PremiseOverturned bool          `json:"premise_overturned" doc:"True when a finding that the flag builds on is overturned"`
	Judgment          *FlagJudgment `json:"judgment" doc:"The last change of the status, back to unsubmitted included. Null before the first one"`
}

type FlagJudgment struct {
	Actor Actor     `json:"actor"`
	At    time.Time `json:"at"`
	Note  string    `json:"note"`
}

type FlagWithText struct {
	Flag
	Text string `json:"text"`
}

type FlagCounts struct {
	Unsubmitted       int              `json:"unsubmitted"`
	Accepted          int              `json:"accepted"`
	OldestUnsubmitted *UnsubmittedFlag `json:"oldest_unsubmitted" doc:"The flag that has waited longest for a judgment, null when there is none"`
}

type UnsubmittedFlag struct {
	Actor Actor     `json:"actor"`
	At    time.Time `json:"at" doc:"When it was saved, or returned to unsubmitted"`
}

type FlagWarning string

const FlagFormatMismatch FlagWarning = "flag_format_mismatch"

type SavedFlag struct {
	Flag
	Warning *FlagWarning `json:"warning" enum:"flag_format_mismatch" doc:"Null unless the text clearly does not match the flag format of the competition"`
	// FlagFormat is set with the warning.
	FlagFormat string `json:"-"`
}
