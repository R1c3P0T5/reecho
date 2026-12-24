package httpapi

import (
	"fmt"
	"net/http"
	"slices"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestSystemLogIsForAdministrators(t *testing.T) {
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
	const newPassword = "second horse"
	service := newService(t)
	s := teamServer{Handler: New(service, false)}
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
	// Only the first logout ends a session.
	for range 2 {
		s.must(t, s.member, "DELETE /session", "", nil)
	}
	if err := service.ResetPassword(t.Context(), "member", newPassword); err != nil {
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
		got = append(got, fmt.Sprintf("%s %s %s %s %s", e.Type, nameOf(e.Actor), nameOf(e.Subject), nameOf(e.InvitedBy), address))
	}
	want := []string{
		"account_created - admin - -",
		"login_failed - admin - 192.0.2.1",
		"login_failed - admin - 198.51.100.1",
		"login_failed - admin - 127.0.0.1",
		"login_failed - - - 192.0.2.1",
		"logged_in admin admin - 192.0.2.1",
		"password_change_failed admin admin - 192.0.2.1",
		"password_changed admin admin - 192.0.2.1",
		"account_created member member admin 192.0.2.1",
		"logged_out member member - 192.0.2.1",
		"password_reset - member - -",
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
