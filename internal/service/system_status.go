package service

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"slices"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// Thresholds of the problems.
const (
	lowSpaceTimesReserved = 3
	maxBackupAge          = 7 * 24 * time.Hour
	failuresOfFailingSync = 3
	maxJobSilence         = 5 * time.Minute
)

// ServerFacts are what only the command that runs the server knows.
type ServerFacts struct {
	Version        string
	Flags          []model.ServerFlag
	InsecureCookie bool
}

// SystemStatus is for system administrators.
func (s *Service) SystemStatus(ctx context.Context, actor Actor) (model.SystemStatus, error) {
	var status model.SystemStatus
	if err := authorize(actor, viewSystemStatus, noRole); err != nil {
		return status, err
	}

	now := s.store.Now()
	var connections []store.CTFdHealth
	var administrators int
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		if status.LastBackupAt, err = tx.LastSystemEventAt(model.EventBackedUp); err != nil {
			return err
		}
		if administrators, err = tx.CountAdministrators(); err != nil {
			return err
		}
		connections, err = tx.CTFdHealth(now)
		return err
	})
	if err != nil {
		return status, err
	}

	status.Version, status.Flags, status.StartedAt = s.facts.Version, s.facts.Flags, s.startedAt.UTC()
	status.Jobs = []model.BackgroundJob{s.syncJob(now)}
	status.Log = recentLog()
	if available, total, reserved, err := s.files.Space(); err == nil && total > 0 {
		status.Disk = &model.DiskSpace{Free: available, Total: total, Reserved: reserved}
	}
	status.DatabaseBytes = sizeIfKnown(databaseSize(s.databasePath))
	status.FileBytes = sizeIfKnown(s.files.Size())
	status.Problems = s.problems(status, connections, administrators, now)
	return status, nil
}

func (s *Service) problems(
	status model.SystemStatus, connections []store.CTFdHealth, administrators int, now time.Time,
) []model.Problem {
	problems := []model.Problem{}
	add := func(problem model.ProblemType) { problems = append(problems, model.Problem{Type: problem}) }

	full := s.files.IsFull()
	if disk := status.Disk; full || disk != nil && disk.Free < lowSpaceTimesReserved*disk.Reserved {
		problems = append(problems, model.Problem{Type: model.ProblemLowSpace, Full: full})
	}
	if count := s.countUnopened(connections); count > 0 {
		problems = append(problems, model.Problem{Type: model.ProblemUnusableKey, Count: count})
	}
	problems = append(problems, failingSyncs(connections)...)
	if slices.ContainsFunc(status.Jobs, func(job model.BackgroundJob) bool { return job.Stopped }) {
		add(model.ProblemStoppedJob)
	}
	if last := status.LastBackupAt; last == nil {
		add(model.ProblemNoRecentBackup)
	} else if age := now.Sub(*last); age > maxBackupAge {
		days := int(age / (24 * time.Hour))
		problems = append(problems, model.Problem{Type: model.ProblemNoRecentBackup, Days: &days})
	}
	if administrators < 2 {
		add(model.ProblemSingleAdministrator)
	}
	if s.facts.InsecureCookie {
		add(model.ProblemInsecureCookie)
	}
	return problems
}

func (s *Service) countUnopened(connections []store.CTFdHealth) (count int) {
	for _, connection := range connections {
		if s.key == nil {
			count++
		} else if _, err := s.key.Open(connection.Sealed, credentialOwner(connection.Source)); err != nil {
			count++
		}
	}
	return count
}

// failingSyncs names each team once for each reason, and no competition.
func failingSyncs(connections []store.CTFdHealth) (problems []model.Problem) {
	for _, c := range connections {
		keeps := c.Failures >= failuresOfFailingSync || c.Waits
		// The key has its own problem. A CTFd that has not opened yet forbids its challenges.
		notOpen := c.Reason == model.CTFdFailureReason(ctfd.Forbidden) && c.NeverSynced
		if c.Reason == "" || c.Reason == model.CTFdKeyUnavailable || c.Ended || notOpen || !keeps {
			continue
		}
		problem := model.Problem{Type: model.ProblemFailingSync, Team: c.TeamName, Reason: c.Reason}
		if !slices.Contains(problems, problem) {
			problems = append(problems, problem)
		}
	}
	return problems
}

func (s *Service) syncJob(now time.Time) model.BackgroundJob {
	job := model.BackgroundJob{Name: "ctfd_sync"}
	alive := s.startedAt
	if last := s.lastSyncCheck.Load(); last != nil {
		run := last.UTC()
		job.LastRunAt, alive = &run, run
	}
	job.Stopped = now.Sub(alive) > maxJobSilence
	return job
}

func recentLog() []model.LogLine {
	lines := []model.LogLine{}
	for _, line := range slices.Backward(log.Recent()) {
		lines = append(lines, model.LogLine{At: line.At.UTC(), Failed: line.Failed, Tag: line.Tag, Message: line.Message, Count: line.Count})
	}
	return lines
}

// sizeIfKnown keeps a size that cannot be read from failing the whole status.
func sizeIfKnown(bytes int64, err error) *int64 {
	if err != nil {
		log.Warn("status", "measure size failed, %v", err)
		return nil
	}
	return &bytes
}

// databaseSize counts the write-ahead log, which holds the newest writes.
func databaseSize(path string) (bytes int64, err error) {
	for _, name := range []string{path, path + "-wal"} {
		info, err := os.Stat(name)
		switch {
		case err == nil:
			bytes += info.Size()
		case !errors.Is(err, fs.ErrNotExist):
			return 0, err
		}
	}
	return bytes, nil
}
