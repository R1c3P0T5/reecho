package httpapi

import (
	"fmt"
	"net/http"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const newAdminPassword = "second horse"

// userManagement is a server with a system administrator and the member of a team.
type userManagement struct {
	teamServer
	teamID, userID, apiToken string
}

func newUserManagement(t *testing.T) userManagement {
	t.Helper()
	s := userManagement{teamServer: newTeamServer(t)}
	var users []model.UserSummary
	s.must(t, s.admin, "GET /system/users", "", &users)
	for _, user := range users {
		if user.Name == "member" {
			s.userID = user.ID
		}
	}
	var account model.Account
	s.must(t, s.member, "GET /me", "", &account)
	s.teamID = account.Teams[0].TeamID
	s.apiToken = s.addClient(t, s.member, s.teamID, `{"name":"member's laptop"}`)
	return s
}

func (s userManagement) change(t *testing.T, action string) {
	t.Helper()
	s.must(t, s.admin, "POST /system/users/"+s.userID+"/"+action, `{"password":"`+newAdminPassword+`"}`, nil)
}

func TestUserManagementIsForAdministrators(t *testing.T) {
	t.Parallel()
	s := newUserManagement(t)
	var team model.Team
	s.must(t, s.admin, "POST /teams", `{"handle":"own","name":"Own"}`, &team)
	adminToken := s.addClient(t, s.admin, team.ID, `{"name":"admin's laptop"}`)

	routes := []string{"GET /system/users"}
	for _, action := range []string{
		"reset-link", "disable", "enable", "add-administrator", "remove-administrator", "revoke-api-tokens",
	} {
		routes = append(routes, "POST /system/users/"+s.userID+"/"+action)
	}
	// The limit on attempts counts each client.
	client := 0
	for _, route := range routes {
		body := ""
		if route != "GET /system/users" {
			body = `{"password":"` + newAdminPassword + `"}`
		}
		for _, by := range []struct {
			name string
			request
			want int
		}{
			{"a captain", request{cookie: s.captain}, http.StatusNotFound},
			{"a member of another team", request{cookie: s.outsider}, http.StatusNotFound},
			{"the client of an administrator", request{authorization: adminToken}, http.StatusForbidden},
			{"the client of a member", request{authorization: s.apiToken}, http.StatusNotFound},
			{"nobody", request{}, http.StatusUnauthorized},
		} {
			client++
			by.peer = fmt.Sprintf("192.0.2.%d:40000", client)
			if status, answer := s.callAs(t, by.request, route, body); status != by.want {
				t.Errorf("%s got %d %s from %s, want %d", by.name, status, answer, route, by.want)
			}
		}
	}
}

func TestDisabledAccountLosesAccess(t *testing.T) {
	t.Parallel()
	s := newUserManagement(t)
	logIn := func(password string) int {
		t.Helper()
		status, _ := s.call(t, nil, "POST /session", `{"name":"member","password":"`+password+`"}`)
		return status
	}
	s.change(t, "disable")
	if status, _ := s.call(t, s.member, "GET /me", ""); status != http.StatusUnauthorized {
		t.Errorf("the session answered %d", status)
	}
	if status, _ := s.callAs(t, request{authorization: s.apiToken}, "GET /teams/"+s.teamID+"/competitions", ""); status != http.StatusUnauthorized {
		t.Errorf("the API token answered %d", status)
	}
	if right, wrong := logIn("correct horse"), logIn("wrong horse"); right != http.StatusForbidden || wrong != http.StatusUnauthorized {
		t.Errorf("logins answered %d and %d", right, wrong)
	}

	var page struct{ Events []model.SystemEvent }
	s.must(t, s.admin, "GET /system/log", "", &page)
	refused := map[model.SystemEventType]int{}
	for _, event := range page.Events {
		refused[event.Type]++
	}
	if refused[model.EventLoginRefusedDisabled] != 1 || refused[model.EventLoginFailed] != 1 {
		t.Errorf("the refused logins left %v", refused)
	}

	s.change(t, "enable")
	if status, _ := s.call(t, s.member, "GET /me", ""); status != http.StatusUnauthorized {
		t.Errorf("the session from before answered %d after enabling", status)
	}
	if status, answer := s.callAs(t, request{authorization: s.apiToken}, "GET /teams/"+s.teamID+"/competitions", ""); status != http.StatusOK {
		t.Errorf("the API token answered %d %s after enabling", status, answer)
	}
}

func TestResetLinkWorksOnce(t *testing.T) {
	t.Parallel()
	s := newUserManagement(t)
	var link struct{ Token string }
	s.must(t, s.admin, "POST /system/users/"+s.userID+"/reset-link", `{"password":"`+newAdminPassword+`"}`, &link)
	use := `{"token":"` + link.Token + `","password":"a new horse"}`
	s.must(t, nil, "POST /password-resets/use", use, nil)
	if status, answer := s.call(t, nil, "POST /password-resets/use", use); status != http.StatusNotFound {
		t.Errorf("the second use answered %d %s", status, answer)
	}
	if status, _ := s.call(t, s.member, "GET /me", ""); status != http.StatusUnauthorized {
		t.Errorf("a session from before answered %d", status)
	}
	if status, _ := s.call(t, s.captain, "GET /me", ""); status != http.StatusOK {
		t.Errorf("the session of another account answered %d", status)
	}
	s.must(t, nil, "POST /session", `{"name":"member","password":"a new horse"}`, nil)
	s.must(t, s.teammate, "GET /teams/"+s.teamID+"/competitions", "", nil)
	if status, _ := s.callAs(t, request{authorization: s.apiToken}, "GET /teams/"+s.teamID+"/competitions", ""); status != http.StatusOK {
		t.Errorf("the API token answered %d", status)
	}
}

func TestRevokedAPITokenStopsWorking(t *testing.T) {
	t.Parallel()
	s := newUserManagement(t)
	s.change(t, "revoke-api-tokens")
	if status, answer := s.callAs(t, request{authorization: s.apiToken}, "GET /teams/"+s.teamID+"/competitions", ""); status != http.StatusUnauthorized {
		t.Errorf("the revoked API token answered %d %s", status, answer)
	}
}
