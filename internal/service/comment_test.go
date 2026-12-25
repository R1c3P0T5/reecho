package service

import (
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func TestCommentsStayInTheirDiscussion(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
	addFinding(t, s, captain, challenge.ID, "Overflows the heap")
	for _, comment := range []struct {
		finding *int64
		text    string
	}{
		{nil, "a"}, {new(int64(2)), "b"}, {new(int64(1)), "c"}, {nil, "d"}, {new(int64(2)), "e"}, {new(int64(2)), "f"},
	} {
		if _, err := s.AddComment(t.Context(), captain, challenge.ID, comment.finding, comment.text); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, new(int64(3)), "g"); !errors.Is(err, ErrFindingNotFound) {
		t.Errorf("a comment on a missing finding got %v", err)
	}

	got, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	edited, err := s.EditFinding(t.Context(), captain, challenge.ID, 1, model.FindingEdit{Version: 1, Title: new("Leaks the stack")})
	if err != nil {
		t.Fatal(err)
	}
	for _, discussion := range []struct {
		name     string
		comments []model.Comment
		want     []string
	}{
		{"the challenge", got.Comments, []string{"a", "d"}},
		{"finding 1", got.Findings[0].Comments, []string{"c"}},
		{"the edited finding 1", edited.Comments, []string{"c"}},
		{"finding 2", got.Findings[1].Comments, []string{"b", "e", "f"}},
	} {
		var texts []string
		for _, comment := range discussion.comments {
			texts = append(texts, comment.Text)
		}
		if !slices.Equal(texts, discussion.want) {
			t.Errorf("%s has comments %q, want %q", discussion.name, texts, discussion.want)
		}
	}
}

func TestCommentsOfChallengeAreBounded(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		for number := range maxCommentsOfChallenge - 1 {
			comment := model.Comment{Text: "Works here", Mentioned: []string{}, At: tx.Now()}
			if number%2 == 0 {
				comment.Finding = new(int64(1))
			}
			comment.Actor.User.ID = captain.user.ID
			if _, err := tx.CreateComment(challenge.ID, comment); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	long := strings.Repeat("a", maxCommentBytes+1)
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, nil, long); !errors.Is(err, ErrInvalidComment) {
		t.Errorf("a comment of %d bytes got %v", len(long), err)
	}
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, nil, long[1:]); err != nil {
		t.Fatal(err)
	}
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, nil, "One more"); !errors.Is(err, ErrTooManyComments) {
		t.Errorf("comment %d of the challenge got %v", maxCommentsOfChallenge+1, err)
	}
}
