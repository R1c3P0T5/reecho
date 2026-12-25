package service

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func eventsAfter(t *testing.T, s *Service, actor Actor, teamID string, since int64) []model.Event {
	t.Helper()
	page, err := s.TeamEvents(t.Context(), actor, teamID, "", since, 1000)
	if err != nil {
		t.Fatal(err)
	}
	return page.Events
}

func TestReaderSeesEveryEventOnce(t *testing.T) {
	const writers, writes = 4, 25
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	otherTeamID := addTeamWithHandle(t, s, captain, "others")

	var writing sync.WaitGroup
	for writer := range writers {
		writing.Go(func() {
			for i := range writes {
				for _, id := range []string{teamID, otherTeamID} {
					draft := model.Competition{CompetitionSummary: model.CompetitionSummary{
						TeamID: id, Handle: fmt.Sprintf("ctf-%d.%d", writer, i), Name: "CTF",
					}}
					if _, err := s.CreateCompetition(t.Context(), captain, draft); err != nil {
						t.Error(err)
					}
				}
			}
		})
	}
	done := make(chan struct{})
	go func() { writing.Wait(); close(done) }()

	readAll := func(isWriting func() bool) {
		t.Helper()
		var cursor, seen int64
		for more := true; more; {
			more = isWriting()
			page, err := s.TeamEvents(t.Context(), captain, teamID, "", cursor, 7)
			if err != nil {
				t.Fatal(err)
			}
			for _, event := range page.Events {
				if seen++; event.Seq != seen {
					t.Fatalf("event %d has seq %d", seen, event.Seq)
				}
			}
			cursor = page.Cursor
			more = more || page.More
		}
		// The first events are the team and its captain.
		if want := int64(2 + writers*writes); seen != want || cursor != want {
			t.Errorf("read %d events up to cursor %d, want %d", seen, cursor, want)
		}
	}
	readAll(func() bool {
		select {
		case <-done:
			return false
		default:
			return true
		}
	})
	// A reader that starts late needs many pages.
	readAll(func() bool { return false })
}

func TestEachChangeAddsItsEvent(t *testing.T) {
	s := openEmptyService(t)
	captain, member := addUser(t, s, "captain"), addUser(t, s, "member")
	othersID := addTeamWithHandle(t, s, member, "others")
	teamID := addTeam(t, s, captain)
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}

	expiresAt := time.Now().Add(time.Hour).UTC().Truncate(time.Second)
	club, token, err := s.CreateInvite(t.Context(), captain,
		model.Invite{TeamID: teamID, Name: "Club", ExpiresAt: expiresAt, UsesLeft: 1})
	must(err)
	_, err = s.JoinTeam(t.Context(), member, token)
	must(err)
	unused, _, err := s.CreateInvite(t.Context(), captain,
		model.Invite{TeamID: teamID, Name: "Unused", ExpiresAt: expiresAt, UsesLeft: 2})
	must(err)
	must(s.DeleteInvite(t.Context(), captain, unused.ID))
	competition, err := s.CreateCompetition(t.Context(), captain, model.Competition{CompetitionSummary: model.CompetitionSummary{
		TeamID: teamID, Handle: "ctf", Name: "CTF",
	}})
	must(err)
	draft := model.Challenge{CompetitionID: competition.ID}
	draft.Name = "Baby pwn"
	challenge, err := s.CreateChallenge(t.Context(), captain, draft)
	must(err)
	addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
	worked, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	must(err)
	// The second round changes nothing.
	for range 2 {
		// Both are captains there already, unlike the member in the team.
		_, err = s.SetMemberRole(t.Context(), member, othersID, member.user.ID, model.RoleCaptain)
		must(err)
		_, err = s.SetMemberRole(t.Context(), captain, teamID, captain.user.ID, model.RoleCaptain)
		must(err)
		_, err = s.UpdateTeam(t.Context(), captain, teamID, model.TeamEdit{Handle: new("renamed"), Name: new("Renamed")})
		must(err)
		_, err = s.SetMemberRole(t.Context(), captain, teamID, member.user.ID, model.RoleCaptain)
		must(err)
		competition, err = s.UpdateCompetition(t.Context(), captain, competition.ID, model.CompetitionEdit{
			Version: competition.Version,
			Handle:  new("quals"), Name: "CTF", StartsAt: new(time.Unix(1_000_000_000, 0)),
			Format: new(model.FormatOther), Website: new("https://ctf.example"),
			CTFtimeURL: new("https://ctftime.org/event/1234/"), Weight: new(new(24.85)), TeamSize: new(new(int64(4))),
			FlagFormat: new("CTF{...}"), Description: new("Rules"),
			Links: new([]model.CompetitionLink{{Label: "Chat", URL: "https://chat.example"}}),
		})
		must(err)
		challenge, err = s.EditChallenge(t.Context(), captain, challenge.ID,
			model.ChallengeEdit{
				Version: challenge.Version, Name: new("Papa pwn"), Category: new("pwn"), Description: new("Get a shell"),
				Connection: new("nc host.example 1"), Points: new(new(int64(100))),
			})
		must(err)
		_, err = s.MoveChallenge(t.Context(), captain, challenge.ID, model.StateDoing, model.StateClosed, "Broken")
		must(err)
		must(s.Assign(t.Context(), captain, challenge.ID, member.user.ID))
		finding := findingsOf(t, s, captain, challenge.ID)[0]
		_, err = s.EditFinding(t.Context(), captain, challenge.ID, 1,
			model.FindingEdit{Version: finding.Version, Title: new("Leaks the stack"), Body: new("With `%p`")})
		must(err)
	}
	invalid := new(model.CloseReason("invalid"))
	_, err = s.JudgeFinding(t.Context(), captain, challenge.ID, 2,
		model.Verdict{Finding: 1, Status: model.FindingClosed, Reason: invalid, Note: "Made up"})
	must(err)
	revoked, _, err := s.CreateAPIToken(t.Context(), captain, model.APIToken{TeamID: teamID, Name: "Revoked", ReadOnly: true})
	must(err)
	kept, _, err := s.CreateAPIToken(t.Context(), member,
		model.APIToken{TeamID: teamID, Name: "Kept", CompetitionID: &competition.ID, ExpiresAt: &expiresAt})
	must(err)
	comment, err := s.AddComment(t.Context(), captain, challenge.ID, new(int64(1)), "Not here")
	must(err)
	script := mustAddFile(t, s, captain, challenge.ID, model.SourceTeam, "solve.py", "one")
	_, _, err = addFile(t, s, captain, challenge.ID, model.SourceTeam, "solve.py", "one")
	must(err)
	handout := mustAddFile(t, s, captain, challenge.ID, model.SourceChallenge, "libc.so", "libc")
	for range 2 {
		must(s.Unassign(t.Context(), captain, challenge.ID, member.user.ID))
		must(s.RevokeAPIToken(t.Context(), captain, revoked.ID))
	}
	must(s.DeleteChallenge(t.Context(), captain, challenge.ID))
	must(s.DeleteCompetition(t.Context(), captain, competition.ID))
	_, err = s.RestoreCompetition(t.Context(), captain, competition.ID)
	must(err)
	must(s.RemoveMember(t.Context(), captain, teamID, member.user.ID))

	expiry := expiresAt.Format(time.RFC3339)
	want := []string{
		`team_changed {"changed":{"handle":{"from":null,"to":"team"},"name":{"from":null,"to":"Team"}}}`,
		`member_changed {"from":null,"to":"captain","user":"CAPTAIN"}`,
		`invite_added {"expires_at":"` + expiry + `","invite":"CLUB","name":"Club","uses":1}`,
		`member_changed {"from":null,"invite":"CLUB","invite_name":"Club","invited_by":"CAPTAIN","to":"member","user":"MEMBER"}`,
		`invite_added {"expires_at":"` + expiry + `","invite":"UNUSED","name":"Unused","uses":2}`,
		`invite_deleted {"invite":"UNUSED","name":"Unused"}`,
		`competition_changed {"change":"added","handle":"ctf","name":"CTF"}`,
		`challenge_added {"name":"Baby pwn"}`,
		`finding_added {"finding":1}`,
		`claimed {"claim":"CLAIM"}`,
		`team_changed {"changed":{"handle":{"from":"team","to":"renamed"},"name":{"from":"Team","to":"Renamed"}}}`,
		`member_changed {"from":"member","to":"captain","user":"MEMBER"}`,
		`competition_changed {"change":"updated","changed":{` +
			`"ctftime_url":{"from":"","to":"https://ctftime.org/event/1234/"},"description":{},"flag_format":{},` +
			`"format":{"from":"","to":"other"},"handle":{"from":"ctf","to":"quals"},"links":{},` +
			`"starts_at":{"from":null,"to":"2001-09-09T01:46:40Z"},"team_size":{"from":null,"to":4},` +
			`"website":{},"weight":{"from":null,"to":24.85}},"version":2}`,
		`challenge_updated {"changed":{"category":{"from":"","to":"pwn"},` +
			`"connection":{"from":"","to":"nc host.example 1"},"description":{},` +
			`"name":{"from":"Baby pwn","to":"Papa pwn"},"points":{"from":null,"to":100}},"version":2}`,
		`challenge_moved {"from":"doing","note":"Broken","to":"closed"}`,
		`assigned {"user":"MEMBER"}`,
		`finding_edited {"finding":1}`,
		`finding_judged {"finding":1,"from":"open","reason":"invalid","to":"closed"}`,
		`token_added {"expires_at":null,"name":"Revoked","read_only":true,"token":"REVOKED"}`,
		`token_added {"expires_at":"` + expiry + `","name":"Kept","read_only":false,"token":"KEPT"}`,
		`commented {"comment":"COMMENT","finding":1}`,
		`attachment_added {"attachment":"SCRIPT","name":"solve.py","version":1}`,
		`attachment_added {"attachment":"HANDOUT","name":"libc.so","version":1}`,
		`challenge_updated {"changed":{"files":{}},"version":3}`,
		`unassigned {"user":"MEMBER"}`,
		`token_revoked {"name":"Revoked","owner":"CAPTAIN","token":"REVOKED"}`,
		`challenge_deleted {"name":"Papa pwn"}`,
		`competition_changed {"change":"deleted","handle":"quals","name":"CTF"}`,
		`competition_changed {"change":"restored","handle":"quals","name":"CTF"}`,
		`member_changed {"from":"captain","name":"member","to":null,"user":"MEMBER"}`,
		`token_revoked {"name":"Kept","owner":"MEMBER","token":"KEPT"}`,
	}
	ids := strings.NewReplacer(captain.user.ID, "CAPTAIN", member.user.ID, "MEMBER", club.ID, "CLUB", unused.ID, "UNUSED",
		comment.ID, "COMMENT", script.ID, "SCRIPT", handout.ID, "HANDOUT", revoked.ID, "REVOKED", kept.ID, "KEPT",
		worked.Claims[0].ID, "CLAIM")
	var got []string
	for _, event := range eventsAfter(t, s, captain, teamID, 0) {
		for id, column := range map[string]*string{competition.ID: event.CompetitionID, challenge.ID: event.ChallengeID} {
			if column != nil && *column != id {
				t.Errorf("%s names the object %s, want %s", event.Type, *column, id)
			}
		}
		data, err := json.Marshal(event.Data)
		must(err)
		got = append(got, string(event.Type)+" "+ids.Replace(string(data)))
	}
	if !slices.Equal(got, want) {
		t.Errorf("the events are\n%s\nwant\n%s", strings.Join(got, "\n"), strings.Join(want, "\n"))
	}
	if events := eventsAfter(t, s, member, othersID, 0); len(events) != 2 {
		t.Errorf("the other team has %d events, want its name and its captain", len(events))
	}
}
