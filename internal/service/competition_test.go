package service

import (
	"errors"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestCompetitionTimes(t *testing.T) {
	t.Parallel()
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
	t.Parallel()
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
	t.Parallel()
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
	t.Parallel()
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
	t.Parallel()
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

func TestBoardCountsFindingsOfEachChallenge(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	draft := model.Challenge{CompetitionID: challenge.CompetitionID}
	draft.Name = "Other"
	other, err := s.CreateChallenge(t.Context(), captain, draft)
	if err != nil {
		t.Fatal(err)
	}
	elsewhere := createChallenge(t, s, captain, teamID)
	for _, title := range []string{"Z", "Y", "X", "A", "B"} {
		addFinding(t, s, captain, challenge.ID, title)
	}
	for _, id := range []string{other.ID, elsewhere.ID} {
		addFinding(t, s, captain, id, "Elsewhere")
	}
	judge := func(challengeID string, finding int64, status model.FindingStatus) {
		t.Helper()
		verdict := model.Verdict{Finding: finding, Status: status, Note: "Tried"}
		if status == model.FindingClosed {
			verdict.Reason = new(model.ReasonDeadEnd)
		}
		if _, err := s.JudgeFinding(t.Context(), captain, challengeID, 1, verdict); err != nil {
			t.Fatal(err)
		}
	}
	for finding, status := range map[int64]model.FindingStatus{1: "confirmed", 2: "confirmed", 3: "closed", 5: "closed"} {
		judge(challenge.ID, finding, status)
	}
	judge(other.ID, 1, "closed")

	board, err := s.Board(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	for i, want := range []struct {
		counts model.FindingCounts
		last   *model.FindingTitle
	}{
		{model.FindingCounts{Open: 1, Confirmed: 2, Closed: 2}, &model.FindingTitle{Number: 4, Title: "A"}},
		{model.FindingCounts{Closed: 1}, nil},
	} {
		got := board.Challenges[i]
		sameLast := got.LastFinding == want.last || got.LastFinding != nil && want.last != nil && *got.LastFinding == *want.last
		if got.Findings != want.counts || !sameLast {
			t.Errorf("%s has %+v and last %+v, want %+v and %+v", got.Name, got.Findings, got.LastFinding, want.counts, want.last)
		}
	}
}
