package httpapi

import (
	"encoding/json"
	"net/http"
	"slices"
	"strings"
	"testing"
)

func TestChangeProfile(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	team := s.ids.Replace("/teams/{team}")
	type profile struct {
		Website     string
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

	nothing := `{"website":"","specialties":[],"bio":""}`
	if status, _ := s.call(t, nil, "PUT /me/profile", nothing); status != http.StatusUnauthorized {
		t.Errorf("without a session got %d", status)
	}
	s.must(t, s.member, "PUT /me/profile", `{"website":"","specialties":["crypto","web"],"bio":""}`, nil)
	var account profile
	s.must(t, s.member, "PUT /me/profile",
		`{"website":" https://example.com/notes ","specialties":["web","crypto"],"bio":""}`, &account)
	// The same keys in another order are no change.
	s.must(t, s.member, "PUT /me/profile",
		`{"website":"https://example.com/notes","specialties":["crypto","web"],"bio":""}`, nil)
	for body, code := range map[string]string{
		`{"website":"javascript:alert(1)","specialties":[],"bio":""}`:                            "invalid_website",
		`{"website":"example.com","specialties":[],"bio":""}`:                                    "invalid_website",
		`{"website":"","specialties":["koh"],"bio":""}`:                                          "invalid_specialties",
		`{"website":"","specialties":["web","web"],"bio":""}`:                                    "invalid_specialties",
		`{"website":"","specialties":["web","pwn","rev","crypto","forensics","osint"],"bio":""}`: "invalid_specialties",
	} {
		status, answer := s.call(t, s.member, "PUT /me/profile", body)
		if status != http.StatusUnprocessableEntity || !strings.Contains(answer, `"code":"`+code+`"`) {
			t.Errorf("%s got %d %s", body, status, answer)
		}
	}

	want := profile{"https://example.com/notes", []string{"web", "crypto"}}
	equal := func(a, b profile) bool { return a.Website == b.Website && slices.Equal(a.Specialties, b.Specialties) }
	if !equal(account, want) {
		t.Errorf("the account holds %v", account)
	}
	got := profiles()
	if !equal(got["member"], want) || !equal(got["captain"], profile{}) {
		t.Errorf("the team lists %v", got)
	}

	s.must(t, s.member, "PUT /me/profile", `{"website":"","specialties":["web","crypto"],"bio":""}`, nil)
	if website := profiles()["member"].Website; website != "" {
		t.Errorf("the removed website is %q", website)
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
		`{"website":{"from":"https://example.com/notes","to":""}}`,
		`{"website":{"from":"","to":"https://example.com/notes"}}`,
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
		return s.call(t, s.member, "PUT /me/profile", `{"website":"","specialties":[],"bio":"`+bio+`"}`)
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
