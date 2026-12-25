package service

import (
	"errors"
	"fmt"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestRetryIsIdempotent(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	owner := addUser(t, s, "owner")
	teamID := addTeam(t, s, owner)
	laptop := clientOf(t, s, owner, teamID, "laptop")
	challenge := createChallenge(t, s, owner, teamID)
	addFinding(t, s, owner, challenge.ID, "Leaks a pointer")

	for operation, run := range map[string]func(actor Actor, text string) (object string, err error){
		"create challenge": func(actor Actor, text string) (string, error) {
			draft := model.Challenge{CompetitionID: challenge.CompetitionID}
			draft.Name = text
			created, err := s.CreateChallenge(t.Context(), actor, draft)
			return created.ID, err
		},
		"add finding": func(actor Actor, text string) (string, error) {
			finding, err := s.AddFinding(t.Context(), actor, challenge.ID, model.Finding{Title: text})
			return fmt.Sprint(finding.Number), err
		},
		"judge finding": func(actor Actor, text string) (string, error) {
			finding, err := s.JudgeFinding(t.Context(), actor, challenge.ID, 1,
				model.Verdict{Finding: 1, Status: model.FindingConfirmed, Note: text})
			return fmt.Sprint(finding.Number), err
		},
		"comment": func(actor Actor, text string) (string, error) {
			comment, err := s.AddComment(t.Context(), actor, challenge.ID, nil, text)
			return comment.ID, err
		},
	} {
		keyed := laptop.WithIdempotencyKey(operation)
		first, err := run(keyed, "a")
		if err != nil {
			t.Fatal(err)
		}
		cursor := lastSeq(t, s, owner, teamID)
		if retried, err := run(keyed, "a"); err != nil || retried != first {
			t.Errorf("a retry of %s got %s and %v, want %s", operation, retried, err, first)
		}
		if _, err := run(keyed, "b"); !errors.Is(err, ErrIdempotencyKeyReused) {
			t.Errorf("%s with the key of another request got %v", operation, err)
		}
		if got := lastSeq(t, s, owner, teamID); got != cursor {
			t.Errorf("a retry of %s added %d events", operation, got-cursor)
		}
	}

	otherChallenge := createChallenge(t, s, owner, teamID)
	for name, reuse := range map[string]func(actor Actor) error{
		"another challenge": func(actor Actor) error {
			_, err := s.AddComment(t.Context(), actor, otherChallenge.ID, nil, "a")
			return err
		},
		"a finding": func(actor Actor) error {
			_, err := s.AddComment(t.Context(), actor, challenge.ID, new(int64(1)), "a")
			return err
		},
		"another operation": func(actor Actor) error {
			_, err := s.AddFinding(t.Context(), actor, challenge.ID, model.Finding{Title: "a"})
			return err
		},
	} {
		if err := reuse(laptop.WithIdempotencyKey("comment")); !errors.Is(err, ErrIdempotencyKeyReused) {
			t.Errorf("the key of a comment on the challenge got %v for %s", err, name)
		}
	}

	// The owner has their own keys.
	if _, err := s.AddComment(t.Context(), owner.WithIdempotencyKey("comment"), challenge.ID, nil, "b"); err != nil {
		t.Errorf("the owner got %v for the key of the client", err)
	}
}
