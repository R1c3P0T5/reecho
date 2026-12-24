package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func (t *Tx) AddSystemEvent(e model.SystemEvent) error {
	return t.exec(`INSERT INTO system_events (type, actor_id, subject_id, invited_by, address, at)
		VALUES (?, ?, ?, ?, ?, ?)`,
		e.Type, idOrNull(e.Actor), idOrNull(e.Subject), idOrNull(e.InvitedBy), e.Address, e.At.Unix())
}

func idOrNull(user *model.UserIdentity) *string {
	if user == nil {
		return nil
	}
	return &user.ID
}

func (t *Tx) SystemEventsBefore(id int64, limit int) ([]model.SystemEvent, error) {
	return list(t, scanSystemEvent, `SELECT e.id, e.type, a.id, a.name, s.id, s.name, i.id, i.name, e.address, e.at
		FROM system_events e
		LEFT JOIN users a ON a.id = e.actor_id
		LEFT JOIN users s ON s.id = e.subject_id
		LEFT JOIN users i ON i.id = e.invited_by
		WHERE e.id < ? ORDER BY e.id DESC LIMIT ?`, id, limit)
}

func (t *Tx) ClearSystemEventAddresses(before time.Time) error {
	return t.exec("UPDATE system_events SET address = NULL WHERE address IS NOT NULL AND at < ?", before.Unix())
}

func scanSystemEvent(row scanner, e *model.SystemEvent) error {
	var actorID, subjectID, inviterID *string
	var actorName, subjectName, inviterName *string
	var at int64
	err := row.Scan(&e.ID, &e.Type, &actorID, &actorName, &subjectID, &subjectName,
		&inviterID, &inviterName, &e.Address, &at)
	if err != nil {
		return err
	}
	e.Actor, e.Subject = identity(actorID, actorName), identity(subjectID, subjectName)
	e.InvitedBy = identity(inviterID, inviterName)
	e.At = time.Unix(at, 0).UTC()
	return nil
}

func identity(id, name *string) *model.UserIdentity {
	if id == nil {
		return nil
	}
	return &model.UserIdentity{ID: *id, Name: *name}
}
