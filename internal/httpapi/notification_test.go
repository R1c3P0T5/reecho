package httpapi

import (
	"fmt"
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestNotificationsKeepToTheirUser(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	list := func(by *http.Cookie) (answer string) {
		t.Helper()
		status, answer := s.call(t, by, "GET /me/notifications", "")
		if status != http.StatusOK {
			t.Fatalf("the notifications answered %d %s", status, answer)
		}
		return answer
	}
	const excerpt, note = `"excerpt":"@teammate look"`, `"note":"Seen"`
	// The member wrote the first finding of the challenge.
	s.must(t, s.teammate, s.ids.Replace("POST /challenges/{challenge}/findings/1/verdicts"),
		`{"version":1,"status":"confirmed","note":"Seen"}`, nil)
	others := map[string]*http.Cookie{"outsider": s.outsider, "administrator": s.admin, "captain": s.captain, "member": s.member}
	before := map[string]string{}
	for name, cookie := range others {
		before[name] = list(cookie)
		if strings.Contains(before[name], excerpt) {
			t.Errorf("the %s reads the comment that mentions the teammate: %s", name, before[name])
		}
	}
	if answer := list(s.teammate); strings.Count(answer, excerpt) != 2 {
		t.Errorf("the teammate reads %s, want two excerpts", answer)
	}
	for name, answer := range before {
		if told := strings.Contains(answer, `"finding_judged"`); told != (name == "member") {
			t.Errorf("the %s is told of the verdict: %t", name, told)
		}
		if strings.Contains(answer, note) != (name == "member") {
			t.Errorf("the %s reads %s", name, answer)
		}
	}
	// The member mentioned the teammate in each team.
	var page model.NotificationPage
	s.must(t, s.teammate, "GET /me/notifications", "", &page)
	teams := map[string]bool{}
	for _, notification := range page.Notifications {
		teams[notification.Team.Name] = true
	}
	if !teams["Others"] || !teams["Team"] || page.Unread != len(page.Notifications) {
		t.Fatalf("the teammate has %d unread notifications in %v", page.Unread, teams)
	}

	for _, filter := range []string{"unread", "mentions"} {
		for name, cookie := range others {
			status, answer := s.call(t, cookie, "GET /me/notifications?filter="+filter, "")
			if status != http.StatusOK || strings.Contains(answer, excerpt) {
				t.Errorf("the %s listing %s got %d %s", name, filter, status, answer)
			}
		}
	}

	readAll := fmt.Sprintf(`{"up_to":%d}`, page.Notifications[0].Number)
	for route, body := range map[string]string{
		"GET /me/notifications": "", "PUT /me/notifications/1/read": "", "PUT /me/notifications/read": readAll,
	} {
		if status, _ := s.call(t, nil, route, body); status != http.StatusUnauthorized {
			t.Errorf("%s without a session got %d", route, status)
		}
	}
	var left struct{ Unread int }
	s.must(t, s.teammate, "PUT /me/notifications/1/read", "", &left)
	if left.Unread != page.Unread-1 {
		t.Errorf("%d notifications are unread after reading one of %d", left.Unread, page.Unread)
	}
	mentioned := page.Notifications[slices.IndexFunc(page.Notifications, func(n model.Notification) bool { return n.Challenge != nil })]
	ofMentioned := fmt.Sprintf(`{"up_to":%d,"challenge":%q}`, page.Notifications[0].Number, mentioned.Challenge.ID)
	for _, name := range []string{"outsider", "administrator"} {
		if status, answer := s.call(t, others[name], "PUT /me/notifications/read", ofMentioned); status != http.StatusNotFound {
			t.Errorf("the %s marked a challenge of another team: %d %s", name, status, answer)
		}
	}
	s.must(t, s.captain, "PUT /me/notifications/read", ofMentioned, nil)
	s.must(t, s.teammate, "PUT /me/notifications/read", readAll, &left)
	if left.Unread != 0 {
		t.Errorf("%d notifications are unread after reading all", left.Unread)
	}
	for name, cookie := range others {
		if after := list(cookie); after != before[name] {
			t.Errorf("reading as the teammate changed the notifications of the %s from %s to %s", name, before[name], after)
		}
	}

	s.must(t, s.admin, s.ids.Replace("DELETE /teams/"+s.otherIDs.Replace("{team}")+"/members/{user}"), "", nil)
	if answer := list(s.teammate); strings.Contains(answer, "Others") || !strings.Contains(answer, "Baby pwn") {
		t.Errorf("after leaving the other team, the teammate reads %s", answer)
	}
}
