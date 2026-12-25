package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func (t *Tx) AddSystemEvent(e model.SystemEvent) error {
	if e.Data == nil {
		e.Data = model.EventData{}
	}
	data, err := json.Marshal(e.Data)
	if err != nil {
		return err
	}
	return t.exec(`INSERT INTO system_events (type, actor_id, subject_id, invited_by, data, address, at)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		e.Type, idOrNull(e.Actor), idOrNull(e.Subject), idOrNull(e.InvitedBy), string(data), e.Address, e.At.Unix())
}

func idOrNull(user *model.UserIdentity) *string {
	if user == nil {
		return nil
	}
	return &user.ID
}

// SystemEventsBefore gives events of the types only, or of every type when types is nil.
func (t *Tx) SystemEventsBefore(id int64, types []model.SystemEventType, limit int) ([]model.SystemEvent, error) {
	var wanted *string
	if types != nil {
		encoded, err := json.Marshal(types)
		if err != nil {
			return nil, err
		}
		text := string(encoded)
		wanted = &text
	}
	return list(t, scanSystemEvent, `SELECT e.id, e.type, a.id, a.name, s.id, s.name, i.id, i.name,
			e.data, e.address, e.at
		FROM system_events e
		LEFT JOIN users a ON a.id = e.actor_id
		LEFT JOIN users s ON s.id = e.subject_id
		LEFT JOIN users i ON i.id = e.invited_by
		WHERE e.id < ?1 AND (?2 IS NULL OR e.type IN (SELECT value FROM json_each(?2)))
		ORDER BY e.id DESC LIMIT ?3`, id, wanted, limit)
}

func (t *Tx) ClearSystemEventAddresses(before time.Time) error {
	return t.exec("UPDATE system_events SET address = NULL WHERE address IS NOT NULL AND at < ?", before.Unix())
}

func scanSystemEvent(row scanner, e *model.SystemEvent) error {
	var actorID, subjectID, inviterID *string
	var actorName, subjectName, inviterName *string
	var data []byte
	var at int64
	err := row.Scan(&e.ID, &e.Type, &actorID, &actorName, &subjectID, &subjectName,
		&inviterID, &inviterName, &data, &e.Address, &at)
	if err != nil {
		return err
	}
	e.Actor, e.Subject = identity(actorID, actorName), identity(subjectID, subjectName)
	e.InvitedBy = identity(inviterID, inviterName)
	e.At = time.Unix(at, 0).UTC()
	return json.Unmarshal(data, &e.Data)
}

func identity(id, name *string) *model.UserIdentity {
	if id == nil {
		return nil
	}
	return &model.UserIdentity{ID: *id, Name: *name}
}

// RecordBackup adds the event of a backup to the database at path, which a server may be using.
// It neither creates nor migrates the database, so another binary's schema is left alone.
func RecordBackup(ctx context.Context, path string) (err error) {
	db, err := connect(path, 1, url.Values{"_txlock": {"immediate"}, "_foreign_keys": {"on"}, "mode": {"rw"}})
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, db.Close()) }()
	return transact(ctx, db, time.Now, func(tx *Tx) error {
		names, err := fs.Glob(migrations, "migrations/*.sql")
		if err != nil {
			return err
		}
		var version int
		if err := tx.row("PRAGMA user_version").Scan(&version); err != nil {
			return err
		}
		if version != len(names) {
			return fmt.Errorf("the database has schema version %d and this binary %d", version, len(names))
		}
		return tx.AddSystemEvent(model.SystemEvent{Type: model.EventBackedUp, At: tx.Now()})
	})
}
