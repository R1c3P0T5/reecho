package service

import (
	"errors"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestCompetitionTimes(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	start := time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	for name, end := range map[string]time.Time{
		"end at the start":               start,
		"end later in the same second":   start.Add(time.Millisecond),
		"end that JSON cannot represent": time.Date(9999, 12, 31, 23, 0, 0, 0, time.FixedZone("", -2*60*60)),
	} {
		_, err := s.CreateCompetition(t.Context(), captain, model.Competition{CompetitionSummary: model.CompetitionSummary{
			TeamID: teamID, Handle: "ctf", Name: "CTF", StartsAt: &start, EndsAt: &end,
		}})
		if !errors.Is(err, ErrInvalidTimes) {
			t.Errorf("%s got %v", name, err)
		}
	}
}

func TestCompetitionHandleIsUniqueWithinTeam(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	otherTeamID := addTeamWithHandle(t, s, captain, "others")
	for _, draft := range []struct {
		teamID, handle string
		want           error
	}{
		{teamID, "ctf", nil},
		{teamID, "CTF", ErrHandleTaken},
		{otherTeamID, "ctf", nil},
	} {
		_, err := s.CreateCompetition(t.Context(), captain, model.Competition{CompetitionSummary: model.CompetitionSummary{
			TeamID: draft.teamID, Handle: draft.handle, Name: "CTF",
		}})
		if !errors.Is(err, draft.want) {
			t.Errorf("%s got %v, want %v", draft.handle, err, draft.want)
		}
	}
}

func TestEditOfOldCompetitionIsRefused(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	created, err := s.CreateCompetition(t.Context(), captain, model.Competition{CompetitionSummary: model.CompetitionSummary{
		TeamID: addTeam(t, s, captain), Handle: "ctf", Name: "CTF",
	}})
	if err != nil {
		t.Fatal(err)
	}
	edit := model.CompetitionEdit{Version: created.Version, Name: "CTF", Description: new("Theirs")}
	if _, err := s.UpdateCompetition(t.Context(), captain, created.ID, edit); err != nil {
		t.Fatal(err)
	}
	edit.Description = new("Mine")
	if _, err := s.UpdateCompetition(t.Context(), captain, created.ID, edit); !errors.Is(err, ErrVersionConflict) {
		t.Errorf("an edit of the old version got %v", err)
	}
	if got, err := s.Competition(t.Context(), captain, created.ID); err != nil || got.Description != "Theirs" {
		t.Errorf("the description is %q, %v, want the first edit", got.Description, err)
	}
}

func TestWebAddressesOfCompetition(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	draft := model.Competition{CompetitionSummary: model.CompetitionSummary{
		TeamID: addTeam(t, s, captain), Handle: "ctf", Name: "CTF",
	}}
	for _, address := range []string{
		"javascript:alert(1)", "data:text/html,x", "//ctf.example", "https:ctf.example", "https://", "https://:443",
		"https://ctf.example@evil.example", "https://ctf.example/\u202egpj", "https://ctf.example/a b",
	} {
		withWebsite, withLink := draft, draft
		withWebsite.Website = address
		withLink.Links = []model.CompetitionLink{{Label: "Rules", URL: address}}
		if _, err := s.CreateCompetition(t.Context(), captain, withWebsite); !errors.Is(err, ErrInvalidWebsite) {
			t.Errorf("the website %q got %v", address, err)
		}
		if _, err := s.CreateCompetition(t.Context(), captain, withLink); !errors.Is(err, ErrInvalidLinks) {
			t.Errorf("the link %q got %v", address, err)
		}
	}
}

func TestCTFtimeURLIsEventAddress(t *testing.T) {
	const event = "https://ctftime.org/event/1234/"
	for address, want := range map[string]string{
		"":                               "",
		"https://ctftime.org/event/1234": event,
		" http://www.CTFtime.org/event/1234/tasks/?a=b#c ": event,
		"https://ctftime.org/ctf/1234":                     "refused",
		"https://ctftime.org/event/list/":                  "refused",
		"https://ctftime.org/event/1234x":                  "refused",
		"https://ctftime.org.evil.example/event/1234":      "refused",
		"https://ctftime.org@evil.example/event/1234":      "refused",
		"javascript://ctftime.org/event/1234":              "refused",
	} {
		got, err := normalizeCTFtimeURL(address)
		if errors.Is(err, ErrInvalidCTFtimeURL) {
			got = "refused"
		}
		if got != want {
			t.Errorf("%q became %q, want %q", address, got, want)
		}
	}
}
