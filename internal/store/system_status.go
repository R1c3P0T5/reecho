package store

import (
	"errors"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// LastSystemEventAt gives nil without an event of the type.
func (t *Tx) LastSystemEventAt(eventType model.SystemEventType) (*time.Time, error) {
	var at int64
	err := t.row("SELECT at FROM system_events WHERE type = ? ORDER BY id DESC LIMIT 1", eventType).Scan(&at)
	if errors.Is(err, ErrNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	last := time.Unix(at, 0).UTC()
	return &last, nil
}

func (t *Tx) CountAdministrators() (count int, err error) {
	err = t.row("SELECT count(*) FROM users WHERE is_admin = 1 AND disabled = 0").Scan(&count)
	return count, err
}

// CTFdHealth is what tells whether the syncs of one CTFd connection fail.
type CTFdHealth struct {
	Source   model.PlatformConnection
	Sealed   []byte
	TeamName string
	// Reason is empty after a sync that succeeded.
	Reason   model.CTFdFailureReason
	Failures int
	// Waits is true when no sync is due until someone acts.
	Waits bool
	// Ended is true for a competition that is over, which no longer syncs.
	Ended bool
	// NeverSynced is true without a sync that succeeded.
	NeverSynced bool
}

// CTFdHealth gives the connection of the competition, or all of them when competitionID is empty.
func (t *Tx) CTFdHealth(now time.Time, competitionID string) ([]CTFdHealth, error) {
	return list(t, func(row scanner, h *CTFdHealth) error {
		return row.Scan(&h.Source.CompetitionID, &h.Source.URL, &h.Source.CredentialKind, &h.Sealed,
			&h.TeamName, &h.Reason, &h.Failures, &h.Waits, &h.Ended,
			&h.NeverSynced)
	}, `SELECT s.competition_id, s.url, s.credential_kind, s.sealed_credential, t.name,
			coalesce(s.last_failure, ''), s.failures, s.next_sync_at IS NULL, coalesce(c.ends_at <= ?, 0),
			s.last_success_at IS NULL
		FROM platform_connections s
		JOIN competitions c ON c.id = s.competition_id AND c.deleted_at IS NULL
		JOIN teams t ON t.id = c.team_id AND t.deleted_at IS NULL
		WHERE ?2 IN ('', s.competition_id)
		ORDER BY t.name`, now.Unix(), competitionID)
}
