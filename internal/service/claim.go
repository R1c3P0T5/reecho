package service

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	minClaimMinutes          = 5
	maxClaimMinutes          = 4 * 60
	maxClaimNoteCharacters   = 200
	maxClaimResultCharacters = 200
)

var (
	ErrInvalidClaimNote = fmt.Errorf(
		"the note must have at most %d characters and no line breaks or control characters", maxClaimNoteCharacters)
	ErrInvalidClaimMinutes = fmt.Errorf("the minutes must be from %d to %d", minClaimMinutes, maxClaimMinutes)
	ErrInvalidClaimResult  = fmt.Errorf(
		"the result must have at most %d characters and no line breaks or control characters", maxClaimResultCharacters)
	ErrClaimEnded        = errors.New("the claim has ended")
	ErrChallengeFinished = errors.New("the challenge is solved or closed")
)

// TeamClaims returns the active claims in the competitions of the team that the actor reaches.
func (s *Service) TeamClaims(ctx context.Context, actor Actor, teamID string) (claims []model.TeamClaim, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, viewTeam, teamID); err != nil {
			return err
		}
		claims, err = tx.ActiveTeamClaims(teamID)
		claims = slices.DeleteFunc(claims, func(c model.TeamClaim) bool { return !actor.reaches(c.Competition) })
		return err
	})
	return claims, err
}

// ClaimWork renews the claim that the actor already has on the challenge, where nil keeps its note, finding or minutes.
func (s *Service) ClaimWork(
	ctx context.Context, actor Actor, challengeID string, note *string, finding **int64, minutes *int64,
) (claimed model.ClaimedWork, renewed bool, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, err := authorizeFindings(tx, actor, editChallenges, challengeID)
		if err != nil {
			return err
		}
		if isFinished(challenge.State) {
			return ErrChallengeFinished
		}
		if finding != nil && *finding != nil && !hasFinding(challenge, **finding) {
			return ErrFindingNotFound
		}
		var claim model.Claim
		if claim, renewed, err = claimChallenge(tx, actor, challenge, note, finding, minutes); err != nil {
			return err
		}

		claimed.DeadEnds = deadEnds(challenge)
		claims, err := tx.Claims(challengeID)
		claimed.OtherClaims = []model.Claim{}
		for _, c := range claims {
			switch {
			case c.ID == claim.ID:
				claimed.Claim = c
			case c.EndedAt == nil:
				claimed.OtherClaims = append(claimed.OtherClaims, c)
			}
		}
		return err
	})
	return claimed, renewed, err
}

// claimChallenge creates the claim of the actor on the challenge, or renews the one that is active.
func claimChallenge(
	tx *store.Tx, actor Actor, challenge model.Challenge, note *string, finding **int64, minutes *int64,
) (claim model.Claim, renewed bool, err error) {
	// write ends a bounded number, and the table allows one claim that has not ended for each actor and challenge.
	expired, err := tx.ExpiredClaimsOn(challenge.ID)
	if err != nil {
		return claim, false, err
	}
	if err := endAsExpired(tx, expired); err != nil {
		return claim, false, err
	}

	claim = model.Claim{
		TeamID: challenge.TeamID, CompetitionID: challenge.CompetitionID, ChallengeID: challenge.ID,
		Actor: actor.author(), StartedAt: tx.Now(),
	}
	own := slices.IndexFunc(challenge.Claims, func(c model.Claim) bool {
		return c.EndedAt == nil && c.Actor.Is(claim.Actor)
	})
	if renewed = own >= 0; renewed {
		claim = challenge.Claims[own]
	}
	if finding != nil && !equalPointee(*finding, claim.Finding) {
		// The note was about other work.
		claim.Finding, claim.Note = *finding, ""
	}
	if err := setClaimTerms(tx, &claim, note, minutes); err != nil {
		return claim, false, err
	}
	change := model.EventClaimRenewed
	if renewed {
		err = tx.UpdateClaim(claim)
	} else {
		change = model.EventClaimed
		claim.ID, err = tx.CreateClaim(claim)
	}
	if err != nil {
		return claim, false, err
	}
	return claim, renewed, recordClaim(tx, actor, claim, change)
}

func setClaimTerms(tx *store.Tx, claim *model.Claim, note *string, minutes *int64) (err error) {
	if note != nil {
		if claim.Note, err = trimLine(*note, maxClaimNoteCharacters, ErrInvalidClaimNote); err != nil {
			return err
		}
	}
	if minutes != nil {
		if *minutes < minClaimMinutes || *minutes > maxClaimMinutes {
			return ErrInvalidClaimMinutes
		}
		claim.Minutes, claim.OwnMinutes = *minutes, true
	}
	return restartTime(tx, claim)
}

// restartTime takes the minutes of the team for a claim that was given none.
func restartTime(tx *store.Tx, claim *model.Claim) (err error) {
	if !claim.OwnMinutes {
		if claim.Minutes, err = tx.ClaimMinutes(claim.TeamID); err != nil {
			return err
		}
	}
	claim.ExpiresAt = tx.Now().Add(time.Duration(claim.Minutes) * time.Minute)
	return nil
}

func equalPointee[T comparable](a, b *T) bool {
	if a == nil || b == nil {
		return a == b
	}
	return *a == *b
}

func deadEnds(challenge model.Challenge) []model.DeadEnd {
	found := []model.DeadEnd{}
	for _, finding := range challenge.Findings {
		if isClosedAs(finding, model.ReasonDeadEnd) {
			found = append(found, model.DeadEnd{
				FindingTitle: model.FindingTitle{Number: finding.Number, Title: finding.Title},
				Note:         effectiveVerdict(finding).Note,
			})
		}
	}
	return found
}

// RenewClaim restarts the time of the actor's own claim.
func (s *Service) RenewClaim(ctx context.Context, actor Actor, claimID string) (claim model.Claim, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if claim, err = authorizeClaim(tx, actor, claimID); err != nil {
			return err
		}
		if !claim.Actor.Is(actor.author()) {
			return ErrForbidden
		}
		if claim.EndedAt != nil {
			return ErrClaimEnded
		}
		if err := restartTime(tx, &claim); err != nil {
			return err
		}
		if err := tx.UpdateClaim(claim); err != nil {
			return err
		}
		if err := recordClaim(tx, actor, claim, model.EventClaimRenewed); err != nil {
			return err
		}
		claim, err = tx.Claim(claimID)
		return err
	})
	return claim, err
}

// ReleaseClaim ends a claim of the actor or their clients, or any claim for a captain.
// It keeps the result only from the owner of the claim, who can give the first one after the end too.
func (s *Service) ReleaseClaim(
	ctx context.Context, actor Actor, claimID, result string,
) (claim model.Claim, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if claim, err = authorizeClaim(tx, actor, claimID); err != nil {
			return err
		}
		own := actor.owns(claim.Actor)
		if !own {
			if err := authorizeInTeam(tx, actor, releaseAnyClaim, claim.TeamID); err != nil {
				return err
			}
		}
		result, err := trimLine(result, maxClaimResultCharacters, ErrInvalidClaimResult)
		if err != nil {
			return err
		}
		if own && claim.Result == "" && result != "" {
			if err := tx.SetClaimResult(claimID, result); err != nil {
				return err
			}
		}
		if claim.EndedAt == nil {
			if err := tx.EndClaim(claimID, tx.Now(), model.ClaimReleased); err != nil {
				return err
			}
			if err := recordClaim(tx, actor, claim, model.EventClaimReleased); err != nil {
				return err
			}
		}
		claim, err = tx.Claim(claimID)
		return err
	})
	return claim, err
}

// One write ends at most this many expired claims, and later writes end the rest.
const maxClaimsEndedByWrite = 100

func endExpiredClaims(tx *store.Tx) error {
	claims, err := tx.ExpiredClaims(maxClaimsEndedByWrite)
	if err != nil {
		return err
	}
	return endAsExpired(tx, claims)
}

// endAsExpired writes the event of each claim once, because the claim has ended afterwards.
func endAsExpired(tx *store.Tx, claims []model.Claim) error {
	for _, claim := range claims {
		if err := tx.EndClaim(claim.ID, claim.ExpiresAt, model.ClaimExpired); err != nil {
			return err
		}
		event := claimEvent(claim, model.EventClaimExpired, claim.Actor, claim.ExpiresAt)
		if err := tx.AddEvent(event); err != nil {
			return err
		}
	}
	return nil
}

func recordClaim(tx *store.Tx, actor Actor, claim model.Claim, change model.EventType) error {
	return tx.AddEvent(claimEvent(claim, change, actor.author(), tx.Now()))
}

func claimEvent(claim model.Claim, change model.EventType, author model.Actor, at time.Time) model.Event {
	return model.Event{
		TeamID:        claim.TeamID,
		Type:          change,
		CompetitionID: &claim.CompetitionID,
		ChallengeID:   &claim.ChallengeID,
		Data:          model.EventData{"claim": claim.ID},
		Actor:         author,
		At:            at,
	}
}

func authorizeClaim(tx *store.Tx, actor Actor, claimID string) (claim model.Claim, err error) {
	claim, err = tx.Claim(claimID)
	if errors.Is(err, store.ErrNotFound) {
		return model.Claim{}, authorize(actor, editChallenges, noRole)
	}
	if err != nil {
		return model.Claim{}, err
	}
	return claim, authorizeInCompetition(tx, actor, editChallenges, claim.TeamID, claim.CompetitionID)
}

func isFinished(state model.ChallengeState) bool {
	return state == model.StateSolved || state == model.StateClosed
}
