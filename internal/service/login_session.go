package service

import (
	"context"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// Sessions returns the sessions of the actor that have not expired, the one of the request first.
func (s *Service) Sessions(ctx context.Context, actor Actor) (sessions []model.Session, err error) {
	if err := authorize(actor, manageOwnSessions, noRole); err != nil {
		return nil, err
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		sessions, err = tx.Sessions(actor.user.ID, actor.tokenHash, tx.Now())
		return err
	})
	return sessions, err
}

// EndSession logs out when the session is that of the request.
func (s *Service) EndSession(ctx context.Context, actor Actor, sessionID string) error {
	if err := authorize(actor, manageOwnSessions, noRole); err != nil {
		return err
	}
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		current, err := tx.DeleteSessionOfUser(actor.user.ID, sessionID, actor.tokenHash)
		if err != nil {
			return err
		}
		event := model.EventSessionEnded
		if current {
			event = model.EventLoggedOut
		}
		return recordAccount(tx, actor, event, actor.user)
	})
}

// EndOtherSessions records each session that it ends.
func (s *Service) EndOtherSessions(ctx context.Context, actor Actor) error {
	if err := authorize(actor, manageOwnSessions, noRole); err != nil {
		return err
	}
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		sessions, err := tx.Sessions(actor.user.ID, actor.tokenHash, tx.Now())
		if err != nil {
			return err
		}
		if err := tx.DeleteOtherSessions(actor.user.ID, actor.tokenHash); err != nil {
			return err
		}
		for _, session := range sessions {
			if session.Current {
				continue
			}
			if err := recordAccount(tx, actor, model.EventSessionEnded, actor.user); err != nil {
				return err
			}
		}
		return nil
	})
}
