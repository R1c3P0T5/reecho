package service

import (
	"context"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// ChangeProfile replaces the profile of the actor, and records nothing when it stays the same.
func (s *Service) ChangeProfile(
	ctx context.Context, actor Actor, profile model.Profile,
) (account model.Account, err error) {
	if err := authorize(actor, changeOwnProfile, noRole); err != nil {
		return model.Account{}, err
	}
	if profile.Website, err = trimWebAddress(profile.Website, ErrInvalidWebsite); err != nil {
		return model.Account{}, err
	}
	if profile.Specialties, err = orderSpecialties(profile.Specialties); err != nil {
		return model.Account{}, err
	}
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := replaceProfile(tx, actor, profile); err != nil {
			return err
		}
		account, err = accountOf(tx, actor.user)
		return err
	})
	return account, err
}

func replaceProfile(tx *store.Tx, actor Actor, profile model.Profile) error {
	former, err := tx.Profile(actor.user.ID)
	if err != nil {
		return err
	}
	changes := profileChanges(former, profile)
	if len(changes) == 0 {
		return nil
	}
	if err := tx.SetProfile(actor.user.ID, profile); err != nil {
		return err
	}
	return recordSystem(tx, actor, model.SystemEvent{
		Type: model.EventProfileChanged, Subject: identity(actor.user), Data: changes,
	})
}

// profileChanges holds the former and the new value of each field that differs.
func profileChanges(former, changed model.Profile) model.EventData {
	changes := model.EventData{}
	if former.Website != changed.Website {
		changes["website"] = model.EventData{"from": former.Website, "to": changed.Website}
	}
	if !slices.Equal(former.Specialties, changed.Specialties) {
		changes["specialties"] = model.EventData{"from": former.Specialties, "to": changed.Specialties}
	}
	return changes
}
