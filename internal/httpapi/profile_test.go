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

	nothing := `{"website":"","specialties":[]}`
	if status, _ := s.call(t, nil, "PUT /me/profile", nothing); status != http.StatusUnauthorized {
		t.Errorf("without a session got %d", status)
	}
	s.must(t, s.member, "PUT /me/profile", `{"website":"","specialties":["crypto","web"]}`, nil)
	var account profile
	s.must(t, s.member, "PUT /me/profile",
		`{"website":" https://example.com/notes ","specialties":["web","crypto"]}`, &account)
	// The same keys in another order are no change.
	s.must(t, s.member, "PUT /me/profile",
		`{"website":"https://example.com/notes","specialties":["crypto","web"]}`, nil)
	for body, code := range map[string]string{
		`{"website":"javascript:alert(1)","specialties":[]}`:                            "invalid_website",
		`{"website":"example.com","specialties":[]}`:                                    "invalid_website",
		`{"website":"","specialties":["koh"]}`:                                          "invalid_specialties",
		`{"website":"","specialties":["web","web"]}`:                                    "invalid_specialties",
		`{"website":"","specialties":["web","pwn","rev","crypto","forensics","osint"]}`: "invalid_specialties",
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

	s.must(t, s.member, "PUT /me/profile", `{"website":"","specialties":["web","crypto"]}`, nil)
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
