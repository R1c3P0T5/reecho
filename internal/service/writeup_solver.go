package service

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// solverOf returns who solved the challenge: the member who saved the first accepted flag, else the one who worked on
// it last, and nobody for an unsolved challenge. It needs the flags and all claims of the challenge, oldest first.
func solverOf(challenge model.Challenge) (solver model.UserIdentity, ok bool) {
	if challenge.State != model.StateSolved {
		return model.UserIdentity{}, false
	}
	// A client acts as a user of its own, so this is also the owner of one.
	for _, flag := range challenge.Flags {
		if flag.Status == model.FlagAccepted {
			return flag.Actor.User, true
		}
	}
	var last time.Time
	for _, claim := range challenge.Claims {
		// An active claim expires later than every ended one.
		end := claim.ExpiresAt
		if claim.EndedAt != nil {
			end = *claim.EndedAt
		}
		if !end.Before(last) {
			solver, ok, last = claim.Actor.User, true, end
		}
	}
	return solver, ok
}
