package service

import (
	"database/sql"
	"errors"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestMentions(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	names := map[string]string{}
	for _, name := range []string{"bob", "bob.", "a-b_c", "Cat"} {
		names[addMember(t, s, captain, teamID, name).user.ID] = name
	}
	addTeamWithHandle(t, s, addUser(t, s, "outsider"), "others")
	challenge := createChallenge(t, s, captain, teamID)

	for text, want := range map[string][]string{
		"@bob and @BOB, @cat":               {"bob", "Cat"},
		"請@bob看，謝謝@Cat。":                    {"bob", "Cat"},
		"_@a-b_c_ **@bob**":                 {"a-b_c", "bob"},
		"@bob/@Cat (@a-b_c)":                {"bob", "Cat", "a-b_c"},
		"Ask @bob. Or @bob- and @Cat...":    {"bob.", "bob", "Cat"},
		"@bobby @outsider @nobody @ @@bob":  nil,
		`\@bob \＠bob @Cat`:                  {"Cat"},
		"請＠bob看，＠Cat":                       {"bob", "Cat"},
		"mail x@bob, root+1@cat":            nil,
		"https://example.com/@bob?u=@cat":   nil,
		"見https://example.com/@bob，@Cat":    {"Cat"},
		"[link](https://example.com/) @bob": {"bob"},
		"`@bob` ``a ` @bob`` @Cat":          {"Cat"},
		"```py\n@bob\n```\n@Cat":            {"Cat"},
		"- a\n  ~~~\n  @bob\n  ~~~\n- @Cat": {"Cat"},
		"Look:\n\n    @bob\n\n@Cat":         {"Cat"},
		"- a\n\n    @bob is in the list":    {"bob"},
		"> ```\n> @bob\n\n@Cat":             {"Cat"},
		"```\n> ```\n@bob\n```\n@Cat":       {"Cat"},
		"`a\n\n@bob`":                       {"bob"},
		"`not closed @bob":                  {"bob"},
		"<div>@bob</div>":                   {"bob"},
	} {
		since := lastSeq(t, s, captain, teamID)
		comment, err := s.AddComment(t.Context(), captain, challenge.ID, nil, text)
		if err != nil {
			t.Fatal(err)
		}
		mentioned, _ := eventsAfter(t, s, captain, teamID, since)[0].Data["mentioned"].([]any)
		var got []string
		for _, id := range mentioned {
			got = append(got, names[id.(string)])
		}
		if comment.Mentioned == nil || len(comment.Mentioned) != len(mentioned) {
			t.Errorf("the comment %q has the mentions %q, and its event %q", text, comment.Mentioned, mentioned)
		}
		if !slices.Equal(got, want) {
			t.Errorf("%q mentions %q, want %q", text, got, want)
		}
	}
}

func TestMentionNotifiesMember(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	laptop := clientOf(t, s, member, teamID, "laptop").WithIdempotencyKey("retried")
	challenge := createChallenge(t, s, captain, teamID)
	for range 2 {
		if _, err := s.AddComment(t.Context(), laptop, challenge.ID, nil, "@member @captain @member"); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.AddComment(t.Context(), member, challenge.ID, nil, "A note to @member"); err != nil {
		t.Fatal(err)
	}
	for name, actor := range map[string]Actor{"member": member, "captain": captain} {
		if got := unreadTypes(t, s, actor); !slices.Equal(got, []model.EventType{model.EventCommented}) {
			t.Errorf("the %s is told of %q, want one comment", name, got)
		}
	}
}

func TestMentionsOfCommentAreBounded(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	text := "@captain"
	for number := range maxMentionsOfComment {
		name := "member-" + strings.Repeat("i", number+1)
		addMember(t, s, captain, teamID, name)
		text += " @" + name
	}
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, nil, text); !errors.Is(err, ErrTooManyMentions) {
		t.Errorf("a comment with %d mentions got %v", maxMentionsOfComment+1, err)
	}
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, nil, strings.TrimPrefix(text, "@captain")); err != nil {
		t.Errorf("a comment with %d mentions got %v", maxMentionsOfComment, err)
	}
}

func TestFailedNotificationKeepsNothing(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	if _, err := db.ExecContext(t.Context(), "CREATE TRIGGER broken BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT, 'broken'); END"); err != nil {
		t.Fatal(err)
	}
	since := lastSeq(t, s, captain, teamID)
	if _, err := s.AddComment(t.Context(), captain, challenge.ID, nil, "@member"); err == nil {
		t.Error("a comment without its notification got no error")
	}
	if events := eventsAfter(t, s, captain, teamID, since); len(events) != 0 {
		t.Errorf("the failed comment left the events %v", events)
	}
	if comments := queryStrings(t, path, "SELECT id FROM comments"); len(comments) != 0 {
		t.Errorf("the failed comment left %q", comments)
	}
}
