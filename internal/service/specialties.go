package service

import (
	"context"
	"errors"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const maxSpecialties = 5

var ErrInvalidSpecialties = errors.New(
	"specialties must be at most 5 keys, each once, of web, pwn, rev, crypto, forensics, osint, misc, " +
		"blockchain, hardware, mobile, ai and programming")

// ChangeSpecialties replaces the specialties of the actor, and records nothing when they stay the same.
func (s *Service) ChangeSpecialties(
	ctx context.Context, actor Actor, specialties []model.Specialty,
) (account model.Account, err error) {
	if err := authorize(actor, changeOwnSpecialties, noRole); err != nil {
		return model.Account{}, err
	}
	specialties, err = orderSpecialties(specialties)
	if err != nil {
		return model.Account{}, err
	}
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := replaceSpecialties(tx, actor, specialties); err != nil {
			return err
		}
		account, err = accountOf(tx, actor.user)
		return err
	})
	return account, err
}

func orderSpecialties(chosen []model.Specialty) ([]model.Specialty, error) {
	ordered := []model.Specialty{}
	for _, key := range model.Specialties {
		if slices.Contains(chosen, key) {
			ordered = append(ordered, key)
		}
	}
	// An unknown or a repeated key leaves the ordered list shorter.
	if len(ordered) != len(chosen) || len(ordered) > maxSpecialties {
		return nil, ErrInvalidSpecialties
	}
	return ordered, nil
}

func replaceSpecialties(tx *store.Tx, actor Actor, specialties []model.Specialty) error {
	former, err := tx.Specialties(actor.user.ID)
	if err != nil || slices.Equal(former, specialties) {
		return err
	}
	if err := tx.SetSpecialties(actor.user.ID, specialties); err != nil {
		return err
	}
	return recordSystem(tx, actor, model.SystemEvent{
		Type: model.EventSpecialtiesChanged, Subject: identity(actor.user),
		Data: model.EventData{"from": former, "to": specialties},
	})
}
