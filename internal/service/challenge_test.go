package service

import (
	"crypto/rand"
	"database/sql"
	"errors"
	"fmt"
	"path/filepath"
	"slices"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func createChallenge(t *testing.T, s *Service, actor Actor, teamID string) model.Challenge {
	t.Helper()
	competition, err := s.CreateCompetition(t.Context(), actor, model.Competition{CompetitionSummary: model.CompetitionSummary{
		TeamID: teamID, Handle: rand.Text(), Name: "CTF",
	}})
	if err != nil {
		t.Fatal(err)
	}
	draft := model.Challenge{CompetitionID: competition.ID, Description: "Pwn me"}
	draft.Name, draft.Connection = "Baby pwn", "nc old.example 1337"
	challenge, err := s.CreateChallenge(t.Context(), actor, draft)
	if err != nil {
		t.Fatal(err)
	}
	return challenge
}

func queryStrings(t *testing.T, path, query string) (values []string) {
	t.Helper()
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	rows, err := db.QueryContext(t.Context(), query)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = rows.Close() }()
	for rows.Next() {
		var value string
		if err := rows.Scan(&value); err != nil {
			t.Fatal(err)
		}
		values = append(values, value)
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return values
}

func TestRevisionsKeepEachVersion(t *testing.T) {
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)

	edit := func(edit model.ChallengeEdit) {
		t.Helper()
		var err error
		edit.Version = challenge.Version
		if challenge, err = s.EditChallenge(t.Context(), captain, challenge.ID, edit); err != nil {
			t.Fatal(err)
		}
	}
	edit(model.ChallengeEdit{Name: new("Baby pwn 2"), Connection: new("nc new.example 1337")})
	edit(model.ChallengeEdit{Points: new(new(int64(500)))})
	edit(model.ChallengeEdit{Name: new("Baby pwn 2")})
	edit(model.ChallengeEdit{Description: new("Pwn me harder")})

	got := queryStrings(t, path, `SELECT concat_ws('|', version, name, description, connection, changed)
		FROM challenge_revisions ORDER BY version`)
	want := []string{
		`1|Baby pwn|Pwn me|nc old.example 1337|[]`,
		`2|Baby pwn 2|Pwn me|nc new.example 1337|["name","connection"]`,
		`3|Baby pwn 2|Pwn me harder|nc new.example 1337|["description"]`,
	}
	if !slices.Equal(got, want) {
		t.Errorf("revisions are %q, want %q", got, want)
	}

	other := createChallenge(t, s, captain, teamID)
	for i, id := range []string{challenge.ID, other.ID} {
		queryStrings(t, path, fmt.Sprintf(
			"UPDATE challenge_revisions SET at = %d + version WHERE challenge_id = '%s' RETURNING at", 100*(i+1), id))
		queryStrings(t, path, fmt.Sprintf(
			"UPDATE events SET at = %d WHERE challenge_id = '%s' RETURNING at", 100*(i+1), id))
	}
	for _, want := range []struct {
		id                    string
		updated, lastChangeAt int64
	}{{challenge.ID, 103, 100}, {other.ID, 201, 200}} {
		got, _, err := s.Challenge(t.Context(), captain, want.id)
		if err != nil {
			t.Fatal(err)
		}
		if got.UpdatedAt.Unix() != want.updated || got.LastChangeAt.Unix() != want.lastChangeAt {
			t.Errorf("a challenge has the times of another version or challenge: %+v, want %+v", got, want)
		}
	}
}

func TestEditOfOldVersionIsRefused(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	first := createChallenge(t, s, captain, teamID)
	edit := model.ChallengeEdit{Version: first.Version, Name: new("Theirs")}
	if _, err := s.EditChallenge(t.Context(), captain, first.ID, edit); err != nil {
		t.Fatal(err)
	}
	edit.Name = new("Mine")
	if _, err := s.EditChallenge(t.Context(), captain, first.ID, edit); !errors.Is(err, ErrVersionConflict) {
		t.Errorf("an edit of the old version got %v", err)
	}
}

func TestDeletedCompetitionNamesItsChallenges(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	before := eventsAfter(t, s, captain, teamID, 0)
	if err := s.DeleteCompetition(t.Context(), captain, challenge.CompetitionID); err != nil {
		t.Fatal(err)
	}
	events := eventsAfter(t, s, captain, teamID, 0)
	if len(events) != len(before)+2 {
		t.Fatalf("%d events, want the %d earlier ones and two deletions", len(events), len(before))
	}
	if last := events[len(events)-1]; last.Type != model.EventChallengeDeleted || last.Data["name"] != challenge.Name {
		t.Errorf("the last event is %s %v", last.Type, last.Data)
	}
}

func TestChallengeEventPagesJoin(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	createChallenge(t, s, captain, teamID)
	for points := range int64(4) {
		_, err := s.EditChallenge(t.Context(), captain, challenge.ID,
			model.ChallengeEdit{Version: 1, Points: new(new(points))})
		if err != nil {
			t.Fatal(err)
		}
	}

	page, err := s.TeamEvents(t.Context(), captain, teamID, challenge.ID, 0, 100)
	if err != nil {
		t.Fatal(err)
	}
	want := page.Events
	slices.Reverse(want)
	if len(want) != 5 {
		t.Fatalf("%d events of the challenge, want 5", len(want))
	}
	before := want[0].Seq + 1
	for i := 0; i < len(want); i += 2 {
		events, more, err := s.ChallengeEvents(t.Context(), captain, challenge.ID, before, 2)
		if err != nil {
			t.Fatal(err)
		}
		if more != (i+2 < len(want)) {
			t.Errorf("the page at %d has more = %t", i, more)
		}
		for j, event := range events {
			if event.Seq != want[i+j].Seq {
				t.Errorf("position %d holds seq %d, want %d", i+j, event.Seq, want[i+j].Seq)
			}
		}
		before = events[len(events)-1].Seq
	}
}
