package httpapi

import (
	"encoding/json"
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestChangeProfile(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	team := s.ids.Replace("/teams/{team}")
	type profile struct {
		Links       []string
		Specialties []string
	}
	profiles := func() map[string]profile {
		var got struct {
			Members []struct {
				Name string
				profile
			}
		}
		s.must(t, s.captain, "GET "+team, "", &got)
		byName := map[string]profile{}
		for _, member := range got.Members {
			byName[member.Name] = member.profile
		}
		return byName
	}

	nothing := `{"discord":"","links":[],"specialties":[],"bio":""}`
	if status, _ := s.call(t, nil, "PUT /me/profile", nothing); status != http.StatusUnauthorized {
		t.Errorf("without a session got %d", status)
	}
	s.must(t, s.member, "PUT /me/profile", `{"discord":"","links":[],"specialties":["crypto","web"],"bio":""}`, nil)
	var account profile
	s.must(t, s.member, "PUT /me/profile",
		`{"discord":"","links":[" https://example.com/notes ","https://example.org"],"specialties":["web","crypto"],"bio":""}`, &account)
	// The same keys in another order are no change.
	s.must(t, s.member, "PUT /me/profile",
		`{"discord":"","links":["https://example.com/notes","https://example.org"],"specialties":["crypto","web"],"bio":""}`, nil)
	for body, code := range map[string]string{
		`{"discord":"","links":["javascript:alert(1)"],"specialties":[],"bio":""}`:                                                                          "invalid_profile_links",
		`{"discord":"","links":["example.com"],"specialties":[],"bio":""}`:                                                                                  "invalid_profile_links",
		`{"discord":"","links":[""],"specialties":[],"bio":""}`:                                                                                             "invalid_profile_links",
		`{"discord":"","links":["https://example.com/a","https://EXAMPLE.com/a/"],"specialties":[],"bio":""}`:                                               "invalid_profile_links",
		`{"discord":"","links":["http://a.example","http://b.example","http://c.example","http://d.example","http://e.example"],"specialties":[],"bio":""}`: "invalid_profile_links",
		`{"discord":"","links":[],"specialties":["koh"],"bio":""}`:                                                                                          "invalid_specialties",
		`{"discord":"","links":[],"specialties":["web","web"],"bio":""}`:                                                                                    "invalid_specialties",
		`{"discord":"","links":[],"specialties":["web","pwn","rev","crypto","forensics","osint"],"bio":""}`:                                                 "invalid_specialties",
	} {
		status, answer := s.call(t, s.member, "PUT /me/profile", body)
		if status != http.StatusUnprocessableEntity || !strings.Contains(answer, `"code":"`+code+`"`) {
			t.Errorf("%s got %d %s", body, status, answer)
		}
	}

	want := profile{[]string{"https://example.com/notes", "https://example.org"}, []string{"web", "crypto"}}
	equal := func(a, b profile) bool {
		return slices.Equal(a.Links, b.Links) && slices.Equal(a.Specialties, b.Specialties)
	}
	if !equal(account, want) {
		t.Errorf("the account holds %v", account)
	}
	got := profiles()
	if !equal(got["member"], want) || !equal(got["captain"], profile{}) {
		t.Errorf("the team lists %v", got)
	}

	s.must(t, s.member, "PUT /me/profile", `{"discord":"","links":[],"specialties":["web","crypto"],"bio":""}`, nil)
	if links := profiles()["member"].Links; len(links) != 0 {
		t.Errorf("the removed links are %q", links)
	}

	var log struct {
		Events []struct {
			Type string
			Data json.RawMessage
		}
	}
	s.must(t, s.admin, "GET /system/log?filter=account_changes", "", &log)
	changes := []string{}
	for _, event := range log.Events {
		if event.Type == "profile_changed" {
			changes = append(changes, string(event.Data))
		}
	}
	// Newest first. A field that stayed the same is left out.
	wantChanges := []string{
		`{"links":{"from":["https://example.com/notes","https://example.org"],"to":[]}}`,
		`{"links":{"from":[],"to":["https://example.com/notes","https://example.org"]}}`,
		`{"specialties":{"from":[],"to":["web","crypto"]}}`,
	}
	if !slices.Equal(changes, wantChanges) {
		t.Errorf("the changes left %v", changes)
	}
}

func TestBio(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	change := func(bio string) (status int, answer string) {
		return s.call(t, s.member, "PUT /me/profile", `{"discord":"","links":[],"specialties":[],"bio":"`+bio+`"}`)
	}
	want := func(bio, stored string) {
		var account struct{ Bio string }
		status, answer := change(bio)
		if err := json.Unmarshal([]byte(answer), &account); err != nil || status != http.StatusOK || account.Bio != stored {
			t.Errorf("%q got %d %q, want %q", bio, status, account.Bio, stored)
		}
	}
	want(` a \r\n\n b `, "a b")
	// A family is one character of seven code points.
	long := strings.Repeat("👨‍👩‍👧‍👦", 160)
	want(long, long)
	for _, bio := range []string{long + "a", `a\u202eb`} {
		if status, answer := change(bio); status != http.StatusUnprocessableEntity ||
			!strings.Contains(answer, `"code":"invalid_bio"`) {
			t.Errorf("%q got %d %s", bio, status, answer)
		}
	}
}

func TestProfileChangeReachesTheTeamsOfTheUserAlone(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	// The member is in both teams of the server, and not in this one.
	var third model.Team
	s.must(t, s.outsider, "POST /teams", `{"handle":"third","name":"Third"}`, &third)
	var account model.Account
	s.must(t, s.member, "GET /me", "", &account)
	teams := map[string]string{
		"team":  s.ids.Replace("/teams/{team}"),
		"other": s.otherIDs.Replace("/teams/{team}"),
		"third": "/teams/" + third.ID,
	}
	readers := map[string]*http.Cookie{"team": s.member, "other": s.member, "third": s.outsider}
	told := func(team string) (users []any) {
		var page model.EventPage
		s.must(t, readers[team], "GET "+teams[team]+"/events", "", &page)
		for _, event := range page.Events {
			if event.Type == model.EventMemberProfileChanged {
				users = append(users, event.Data["user"])
			}
		}
		return users
	}
	want := func(changes int) {
		t.Helper()
		for team, times := range map[string]int{"team": changes, "other": changes, "third": 0} {
			if users := told(team); !slices.Equal(users, slices.Repeat([]any{account.ID}, times)) {
				t.Errorf("%s was told of %v, want %d changes", team, users, times)
			}
		}
	}

	s.must(t, s.member, "PUT /me/profile", `{"discord":"","links":[],"specialties":[],"bio":"Pwn"}`, nil)
	// Saving the same profile again changes nothing.
	s.must(t, s.member, "PUT /me/profile", `{"discord":"","links":[],"specialties":[],"bio":"Pwn"}`, nil)
	want(1)
	s.must(t, s.member, "PUT /me/picture", uploadForm("face.png", testPicture(t), ""), nil)
	s.must(t, s.member, "DELETE /me/picture", "", nil)
	want(3)
}

func TestDiscordName(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	change := func(name string) (status int, answer string) {
		return s.call(t, s.member, "PUT /me/profile", `{"discord":"`+name+`","links":[],"specialties":[],"bio":""}`)
	}
	for entered, stored := range map[string]string{
		" @Night.Owl_7 ": "night.owl_7", "ab": "ab", strings.Repeat("a", 32): strings.Repeat("a", 32), "@": "",
	} {
		var account struct{ Discord string }
		status, answer := change(entered)
		if err := json.Unmarshal([]byte(answer), &account); err != nil || status != http.StatusOK ||
			account.Discord != stored {
			t.Errorf("%q got %d %q, want %q", entered, status, account.Discord, stored)
		}
	}
	// The last one is the Kelvin sign, which lowercases to an ASCII k.
	for _, name := range []string{
		"a", strings.Repeat("a", 33), "night owl", "a..b", "name#1234", "https://discord.gg/abc", `owl\u212a`,
	} {
		if status, answer := change(name); status != http.StatusUnprocessableEntity ||
			!strings.Contains(answer, `"code":"invalid_discord_name"`) {
			t.Errorf("%q got %d %s", name, status, answer)
		}
	}
}
