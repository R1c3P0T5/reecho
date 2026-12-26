package httpapi

import (
	"net/http"
	"slices"
	"strings"
	"testing"
)

func TestChangeSpecialties(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	team := s.ids.Replace("/teams/{team}")
	specialties := func() map[string][]string {
		var got struct {
			Members []struct {
				Name        string
				Specialties []string
			}
		}
		s.must(t, s.captain, "GET "+team, "", &got)
		byName := map[string][]string{}
		for _, member := range got.Members {
			byName[member.Name] = member.Specialties
		}
		return byName
	}

	if status, _ := s.call(t, nil, "PUT /me/specialties", `{"specialties":[]}`); status != http.StatusUnauthorized {
		t.Errorf("without a session got %d", status)
	}
	s.must(t, s.member, "PUT /me/specialties", `{"specialties":["crypto","web"]}`, nil)
	// The same keys in another order are no change.
	s.must(t, s.member, "PUT /me/specialties", `{"specialties":["web","crypto"]}`, nil)
	for _, body := range []string{
		`{"specialties":["koh"]}`,
		`{"specialties":["web","web"]}`,
		`{"specialties":["web","pwn","rev","crypto","forensics","osint"]}`,
	} {
		status, answer := s.call(t, s.member, "PUT /me/specialties", body)
		if status != http.StatusUnprocessableEntity || !strings.Contains(answer, `"code":"invalid_specialties"`) {
			t.Errorf("%s got %d %s", body, status, answer)
		}
	}

	got := specialties()
	if !slices.Equal(got["member"], []string{"web", "crypto"}) || len(got["captain"]) != 0 {
		t.Errorf("the team lists %v", got)
	}
	var log struct{ Events []struct{ Type string } }
	s.must(t, s.admin, "GET /system/log?filter=account_changes", "", &log)
	changes := 0
	for _, event := range log.Events {
		if event.Type == "specialties_changed" {
			changes++
		}
	}
	if changes != 1 {
		t.Errorf("one change left %d events", changes)
	}
}
