package service

import (
	"errors"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const maxSpecialties = 5

var ErrInvalidSpecialties = errors.New(
	"specialties must be at most 5 keys, each once, of web, pwn, rev, crypto, forensics, osint, misc, " +
		"blockchain, hardware, mobile, ai and programming")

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
