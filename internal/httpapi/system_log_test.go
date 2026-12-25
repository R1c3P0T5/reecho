package httpapi

import (
	"fmt"
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestSystemLogIsForAdministrators(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	for _, reader := range []struct {
		name   string
		cookie *http.Cookie
		want   int
	}{
		{"an administrator", s.admin, http.StatusOK},
		{"a captain", s.captain, http.StatusForbidden},
		{"nobody", nil, http.StatusUnauthorized},
	} {
		if status, answer := s.call(t, reader.cookie, "GET /system/log", ""); status != reader.want {
			t.Errorf("%s got %d %s, want %d", reader.name, status, answer, reader.want)
		}
	}
}

func TestAccountOperationsLeaveEvents(t *testing.T) {
	t.Parallel()
	const newPassword = "second horse"
	service := newService(t)
	s := teamServer{Handler: New(t.Context(), service, false)}
	refused := func(by *http.Cookie, route, body string) {
		t.Helper()
		if status, answer := s.call(t, by, route, body); status != http.StatusUnauthorized && status != http.StatusForbidden {
			t.Fatalf("%s answered %d %s", route, status, answer)
		}
	}

	const remote, loopback, header = "192.0.2.1:40000", "127.0.0.1:40000", "198.51.100.1"
	for _, from := range []request{{peer: remote, forwardedFor: header}, {peer: loopback, forwardedFor: header}, {peer: loopback}} {
		from.method, from.path, from.body = http.MethodPost, "/api/v1/session", `{"name":"admin","password":"typed password"}`
		if response := send(t, s, from); response.Code != http.StatusUnauthorized {
			t.Fatalf("a failed login answered %d %s", response.Code, response.Body)
		}
	}
	refused(nil, "POST /session", `{"name":"typed-password","password":"typed password"}`)
	s.admin = logIn(t, s, adminLogin)
	refused(s.admin, "PUT /me/password", `{"current_password":"typed password","new_password":"`+newPassword+`"}`)
	s.must(t, s.admin, "PUT /me/password", `{"current_password":"`+adminPassword+`","new_password":"`+newPassword+`"}`, nil)
	var team model.Team
	s.must(t, s.admin, "POST /teams", `{"handle":"team","name":"Team"}`, &team)
	s.member = s.signUp(t, s.invite(t, s.admin, team.ID, 1).Token, "member")
	refused(nil, "PUT /me/name", `{"name":"renamed","current_password":"correct horse"}`)
	refused(s.member, "PUT /me/name", `{"name":"renamed","current_password":"typed password"}`)
	s.must(t, s.member, "PUT /me/name", `{"name":"renamed","current_password":"correct horse"}`, nil)
	// Only the first logout ends a session.
	for range 2 {
		s.must(t, s.member, "DELETE /session", "", nil)
	}
	if _, err := service.ResetPassword(t.Context(), "renamed", newPassword); err != nil {
		t.Fatal(err)
	}

	var log struct{ Events []model.SystemEvent }
	s.must(t, s.admin, "GET /system/log", "", &log)
	var got []string
	for _, e := range slices.Backward(log.Events) {
		address := "-"
		if e.Address != nil {
			address = *e.Address
		}
		got = append(got, fmt.Sprintf("%s %s %s %s %s %v",
			e.Type, nameOf(e.Actor), nameOf(e.Subject), nameOf(e.InvitedBy), address, e.Data))
	}
	// Every event shows the current name.
	want := []string{
		"account_created - admin - - map[]",
		"login_failed - admin - 192.0.2.1 map[]",
		"login_failed - admin - 198.51.100.1 map[]",
		"login_failed - admin - 127.0.0.1 map[]",
		"login_failed - - - 192.0.2.1 map[]",
		"logged_in admin admin - 192.0.2.1 map[]",
		"password_change_failed admin admin - 192.0.2.1 map[]",
		"password_changed admin admin - 192.0.2.1 map[]",
		"account_created renamed renamed admin 192.0.2.1 map[]",
		"name_change_failed renamed renamed - 192.0.2.1 map[]",
		"name_changed renamed renamed - 192.0.2.1 map[from:member to:renamed]",
		"logged_out renamed renamed - 192.0.2.1 map[]",
		"password_reset - renamed - - map[]",
	}
	if !slices.Equal(got, want) {
		t.Errorf("the system log holds\n%q, want\n%q", got, want)
	}
}

func nameOf(user *model.UserIdentity) string {
	if user == nil {
		return "-"
	}
	return user.Name
}

func TestSystemLogFilterKeepsOtherEvents(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	s.call(t, nil, "POST /session", `{"name":"nobody-here","password":"wrong password"}`)
	status, answer := s.call(t, s.admin, "GET /system/log?filter=failed_logins", "")
	if status != http.StatusOK || !strings.Contains(answer, `"login_failed"`) || strings.Contains(answer, `"account_created"`) {
		t.Errorf("failed logins got %d %s", status, answer)
	}
	response := send(t, s, request{method: "GET", path: "/api/v1/system/log", cookie: s.admin})
	if got := response.Header().Get("Cache-Control"); got != "no-store" {
		t.Errorf("Cache-Control is %q", got)
	}
}
