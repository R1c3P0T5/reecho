package service

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const maxVerdictNoteCharacters = 500

var (
	ErrInvalidVerdict = errors.New(
		"a verdict must change the status, and it has a reason only when it closes the finding")
	ErrInvalidDuplicate = errors.New(
		"only an open finding can be a duplicate, and only of another finding that is not a duplicate at that time")
	ErrNoteRequired       = errors.New("a verdict needs a note that says why")
	ErrInvalidVerdictNote = fmt.Errorf(
		"the note must have at most %d characters and no line breaks or control characters", maxVerdictNoteCharacters)
)

// JudgeFinding ignores the actor and time of the verdict. The version is the one that the verdict is about.
func (s *Service) JudgeFinding(
	ctx context.Context, actor Actor, challengeID string, version int64, verdict model.Verdict,
) (finding model.Finding, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, current, err := findingOf(tx, actor, editChallenges, challengeID, verdict.Finding)
		if err != nil {
			return err
		}
		if version != current.Version {
			return ErrVersionConflict
		}
		if err := validateVerdict(challenge, current, &verdict); err != nil {
			return err
		}

		verdict.Actor.User.ID, verdict.At = actor.user.ID, tx.Now()
		judged := current
		judged.Status = verdict.Status
		judged.Version++
		if err := tx.UpdateFinding(challengeID, judged); err != nil {
			return err
		}
		if err := tx.AddVerdict(challengeID, judged.Version, verdict); err != nil {
			return err
		}
		data := model.EventData{"finding": verdict.Finding, "from": current.Status, "to": verdict.Status}
		if verdict.Reason != nil {
			data["reason"] = *verdict.Reason
		}
		if err := tx.RestartClaim(challengeID, actor.user.ID); err != nil {
			return err
		}
		if err := recordChallenge(tx, actor, challenge, model.EventFindingJudged, data); err != nil {
			return err
		}
		_, finding, err = findingOf(tx, actor, viewTeam, challengeID, verdict.Finding)
		return err
	})
	return finding, err
}

var closeReasons = []model.CloseReason{model.ReasonDeadEnd, model.ReasonInvalid, model.ReasonDuplicate}

func isFindingStatus(status model.FindingStatus) bool {
	return status == model.FindingOpen || status == model.FindingConfirmed || status == model.FindingClosed
}

func validateVerdict(challenge model.Challenge, current model.Finding, v *model.Verdict) (err error) {
	if v.Note, err = trimLine(v.Note, maxVerdictNoteCharacters, ErrInvalidVerdictNote); err != nil {
		return err
	}
	if v.Note == "" {
		return ErrNoteRequired
	}
	closes := v.Status == model.FindingClosed
	if v.Status == current.Status || closes != (v.Reason != nil) || !isFindingStatus(v.Status) {
		return ErrInvalidVerdict
	}
	if closes && !slices.Contains(closeReasons, *v.Reason) {
		return ErrInvalidVerdict
	}
	isDuplicate := closes && *v.Reason == model.ReasonDuplicate
	if isDuplicate != (v.DuplicateOf != nil) {
		return ErrInvalidDuplicate
	}
	if isDuplicate && (current.Status != model.FindingOpen || !isOriginal(challenge, current.Number, *v.DuplicateOf)) {
		return ErrInvalidDuplicate
	}
	return nil
}

// isOriginal refuses a finding that is a duplicate now, so that no ring of duplicates forms; a chain can, by a later verdict.
func isOriginal(challenge model.Challenge, duplicate, original int64) bool {
	return original != duplicate && hasFinding(challenge, original) &&
		!isClosedAs(challenge.Findings[original-1], model.ReasonDuplicate)
}

func isClosedAs(finding model.Finding, reason model.CloseReason) bool {
	if finding.Status != model.FindingClosed {
		return false
	}
	return *finding.Verdicts[len(finding.Verdicts)-1].Reason == reason
}
