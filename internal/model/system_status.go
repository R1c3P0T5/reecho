package model

import "time"

type ProblemType string

const (
	ProblemLowSpace            ProblemType = "low_space"
	ProblemUnusableKey         ProblemType = "unusable_key"
	ProblemFailingSync         ProblemType = "failing_sync"
	ProblemStoppedJob          ProblemType = "stopped_job"
	ProblemNoRecentBackup      ProblemType = "no_recent_backup"
	ProblemSingleAdministrator ProblemType = "single_administrator"
	ProblemInsecureCookie      ProblemType = "insecure_cookie"
)

// Problem is something that the administrator of the server has to act on.
type Problem struct {
	Type ProblemType `json:"type"`
	// Team and Reason are of a failing sync.
	Team   string            `json:"team,omitempty"`
	Reason CTFdFailureReason `json:"reason,omitempty"`
	// Days is the age of the last backup, absent without one.
	Days *int `json:"days,omitempty"`
	// Full is of low space: the last write found the disk or quota full.
	Full bool `json:"full,omitempty"`
	// Count is how many stored credentials the key does not open.
	Count int `json:"count,omitempty"`
}

type ServerFlag struct {
	Name  string `json:"name"`
	Value string `json:"value"`
}

type DiskSpace struct {
	Free     uint64 `json:"free"`
	Total    uint64 `json:"total"`
	Reserved uint64 `json:"reserved" doc:"Below this much free space, files are refused"`
}

type BackgroundJob struct {
	Name      string     `json:"name"`
	LastRunAt *time.Time `json:"last_run_at"`
	Stopped   bool       `json:"stopped"`
}

type LogLine struct {
	At      time.Time `json:"at"`
	Failed  bool      `json:"failed" doc:"A failure instead of a warning"`
	Tag     string    `json:"tag"`
	Message string    `json:"message" doc:"Without names, addresses and error texts, which the log of the process has"`
	Count   int       `json:"count" doc:"How often the line came in a row, the last time at at"`
}

type SystemStatus struct {
	Problems      []Problem       `json:"problems"`
	Version       string          `json:"version"`
	StartedAt     time.Time       `json:"started_at"`
	Flags         []ServerFlag    `json:"flags"`
	Disk          *DiskSpace      `json:"disk" doc:"Null when the system does not tell it"`
	DatabaseBytes *int64          `json:"database_bytes" doc:"Null when it cannot be read"`
	FileBytes     *int64          `json:"file_bytes" doc:"Null when it cannot be read"`
	LastBackupAt  *time.Time      `json:"last_backup_at"`
	Jobs          []BackgroundJob `json:"jobs"`
	Log           []LogLine       `json:"log" doc:"The latest warnings and failures since the start, newest first"`
}
