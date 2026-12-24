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
	maxVerdictNoteCharacters = 500
	verdictUndoWindow        = 10 * time.Minute
)

var (
	ErrInvalidVerdict = errors.New(
		"a verdict must change the status, and it has a reason only when it closes the finding")
	ErrInvalidDuplicate = errors.New(
		"only an open finding can be a duplicate, and only of another finding that is not a duplicate at that time")
	ErrNoteRequired       = errors.New("a verdict needs a note that says why")
	ErrInvalidVerdictNote = fmt.Errorf(
		"the note must have at most %d characters and no line breaks or control characters", maxVerdictNoteCharacters)
	ErrVerdictStands = fmt.Errorf(
		"a verdict can be undone only by its actor, within %d minutes, before the next change or comment on the finding, "+
			"and while the original of the duplicate that it restores is not a duplicate itself",
		verdictUndoWindow/time.Minute)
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

// UndoVerdict returns the finding to the status and reason from before the verdict that gave it the version.
func (s *Service) UndoVerdict(
	ctx context.Context, actor Actor, challengeID string, number, version int64,
) (finding model.Finding, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		challenge, current, err := findingOf(tx, actor, editChallenges, challengeID, number)
		if err != nil {
			return err
		}
		given := slices.IndexFunc(current.Verdicts, func(v model.Verdict) bool { return v.Version == version })
		if given < 0 {
			return ErrNotFound
		}
		verdict := current.Verdicts[given]
		if verdict.UndoneAt != nil {
			finding = current
			return nil
		}
		// A verdict keeps its time in seconds.
		if verdict.Actor.User.ID != actor.user.ID || version != current.Version ||
			tx.Now().Truncate(time.Second).Sub(verdict.At) > verdictUndoWindow {
			return ErrVerdictStands
		}
		// The version rules out a later verdict or edit, and the event a later comment.
		judged, change, err := tx.LastFindingChange(challengeID, number)
		if err != nil {
			return err
		}
		if change != model.EventFindingJudged {
			return ErrVerdictStands
		}

		restored := current
		restored.Status = model.FindingOpen
		restored.Verdicts = current.Verdicts[:given]
		data := model.EventData{"finding": number, "from": current.Status, "judged": judged}
		if before := standingVerdict(restored); before != nil {
			restored.Status = before.Status
			if before.DuplicateOf != nil && !isOriginal(challenge, number, *before.DuplicateOf) {
				return ErrVerdictStands
			}
			if before.Reason != nil {
				data["reason"] = *before.Reason
			}
		}
		data["to"] = restored.Status
		restored.Version++
		if err := tx.UpdateFinding(challengeID, restored); err != nil {
			return err
		}
		if err := tx.UndoVerdict(challengeID, number, version, tx.Now()); err != nil {
			return err
		}
		if err := recordChallenge(tx, actor, challenge, model.EventVerdictUndone, data); err != nil {
			return err
		}
		_, finding, err = findingOf(tx, actor, viewTeam, challengeID, number)
		return err
	})
	return finding, err
}

// standingVerdict returns the verdict that gave the finding its status, nil for a finding that has none.
func standingVerdict(finding model.Finding) *model.Verdict {
	for i, verdict := range slices.Backward(finding.Verdicts) {
		if verdict.UndoneAt == nil {
			return &finding.Verdicts[i]
		}
	}
	return nil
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
	return *standingVerdict(finding).Reason == reason
}
