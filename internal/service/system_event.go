package service

import (
	"cmp"
	"context"
	"fmt"
	"math"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const addressLifetime = 180 * 24 * time.Hour

var typesOfFilter = map[model.SystemLogFilter][]model.SystemEventType{
	model.FilterFailedLogins: {model.EventLoginFailed, model.EventLoginRefusedDisabled},
	model.FilterAccountChanges: {
		model.EventAccountCreated, model.EventPasswordChanged, model.EventPasswordReset, model.EventNameChanged,
		model.EventAccountDisabled, model.EventAccountEnabled, model.EventAdministratorAdded,
		model.EventAdministratorRemoved, model.EventAPITokensRevoked, model.EventResetLinkCreated,
		model.EventPasswordResetByLink, model.EventSpecialtiesChanged,
		model.EventProfileChanged,
	},
	model.FilterTeamChanges: {model.EventTeamDeleted, model.EventTeamRestored, model.EventTeamPurged},
}

// SystemLog returns the events before the ID, newest first, or the newest when before is 0.
// An empty filter gives every event.
func (s *Service) SystemLog(
	ctx context.Context, actor Actor, filter model.SystemLogFilter, before int64, limit int,
) (events []model.SystemEvent, more bool, err error) {
	if err := authorize(actor, viewSystemLog, noRole); err != nil {
		return nil, false, err
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		found, err := tx.SystemEventsBefore(cmp.Or(before, math.MaxInt64), typesOfFilter[filter], limit+1)
		events, more = cutPage(found, limit)
		return err
	})
	return events, more, err
}

// recordSystem runs in the transaction of the change that the event describes.
func recordSystem(tx *store.Tx, actor Actor, event model.SystemEvent) error {
	event.Actor = identity(actor.user)
	if actor.address != "" {
		event.Address = &actor.address
	}
	event.At = tx.Now()
	if err := clearOldAddresses(tx); err != nil {
		return err
	}
	return tx.AddSystemEvent(event)
}

func clearOutdated(tx *store.Tx) error {
	if err := tx.DeleteExpiredSessions(tx.Now()); err != nil {
		return err
	}
	return clearOldAddresses(tx)
}

func clearOldAddresses(tx *store.Tx) error {
	return tx.ClearSystemEventAddresses(tx.Now().Add(-addressLifetime))
}

func recordAccount(tx *store.Tx, actor Actor, event model.SystemEventType, subject model.User) error {
	return recordSystem(tx, actor, model.SystemEvent{Type: event, Subject: identity(subject)})
}

// identity returns nil for the zero user, who is unknown.
func identity(user model.User) *model.UserIdentity {
	if user.ID == "" {
		return nil
	}
	return &model.UserIdentity{ID: user.ID, Name: user.Name}
}

// recordRefusal returns the refusal once its event is stored.
func (s *Service) recordRefusal(
	ctx context.Context, actor Actor, event model.SystemEventType, subject model.User, refusal error,
) error {
	// A client that disconnects during the password check still leaves the event.
	err := s.store.Write(context.WithoutCancel(ctx), func(tx *store.Tx) error {
		return recordAccount(tx, actor, event, subject)
	})
	if err != nil {
		return fmt.Errorf("record %s, %w", event, err)
	}
	return refusal
}
