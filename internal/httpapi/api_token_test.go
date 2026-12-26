package httpapi

import (
	"fmt"
	"net/http"
	"strings"
	"testing"
)

func TestClientRefusedOnAccountRoutes(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	var other struct{ Teams []struct{ ID string } }
	s.must(t, s.admin, "GET /me", "", &other)
	ofAdministrator := request{authorization: s.addClient(t, s.admin, other.Teams[0].ID, `{"name":"laptop"}`)}
	for route, body := range map[string]string{
		"GET /me":                      "",
		"PUT /me/password":             `{"current_password":"second horse","new_password":"third horse"}`,
		"PUT /me/name":                 `{"name":"renamed","current_password":"second horse"}`,
		"PUT /me/specialties":          `{"specialties":["web"]}`,
		"PUT /me/profile":              `{"website":"","specialties":[]}`,
		"DELETE /session":              "",
		"POST /teams":                  `{"handle":"mine","name":"Mine"}`,
		"POST /invites/accept":         `{"token":"any"}`,
		"GET /system/log":              "",
		"GET /me/notifications":        "",
		"GET /me/writeups-due":         "",
		"PUT /me/notifications/1/read": "",
		"PUT /me/notifications/read":   `{"up_to":1}`,
	} {
		if status, answer := s.callAs(t, ofAdministrator, route, body); status != http.StatusForbidden {
			t.Errorf("%s: client of the administrator got %d %s, want 403", route, status, answer)
		}
	}
}

func TestBearerTokenOverridesCookie(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	team := s.ids.Replace("/teams/{team}")
	for name, r := range map[string]struct {
		by   request
		want int
	}{
		"wrong token with a session":       {request{authorization: "Bearer reecho_wrong", cookie: s.captain}, http.StatusUnauthorized},
		"empty token with a session":       {request{authorization: "Bearer", cookie: s.captain}, http.StatusUnauthorized},
		"token with an outsider's session": {request{authorization: s.client, cookie: s.outsider}, http.StatusForbidden},
		"tab before a wrong token":         {request{authorization: "Bearer\treecho_wrong", cookie: s.captain}, http.StatusUnauthorized},
		"colon before a wrong token":       {request{authorization: "bEARER:reecho_wrong", cookie: s.captain}, http.StatusUnauthorized},
		"tab before the token":             {request{authorization: "Bearer\t" + strings.TrimPrefix(s.client, "Bearer "), cookie: s.outsider}, http.StatusForbidden},
		"lower case scheme":                {request{authorization: "b" + s.client[1:]}, http.StatusForbidden},
		"login of a proxy with a session":  {request{authorization: "Basic cHJveHk6cHJveHk=", cookie: s.captain}, http.StatusOK},
		"token as a session":               {request{cookie: &http.Cookie{Name: s.captain.Name, Value: strings.TrimPrefix(s.client, "Bearer ")}}, http.StatusUnauthorized},
		"session as a token":               {request{authorization: "Bearer " + s.captain.Value}, http.StatusUnauthorized},
	} {
		if status, answer := s.callAs(t, r.by, "PATCH "+team, `{"name":"Renamed"}`); status != r.want {
			t.Errorf("%s got %d %s, want %d", name, status, answer, r.want)
		}
	}

	fromOtherSite := request{authorization: s.client, site: "cross-site"}
	status, answer := s.callAs(t, fromOtherSite, s.ids.Replace("POST /challenges/{challenge}/comments"), `{"text":"Hi"}`)
	if status != http.StatusForbidden || !strings.Contains(answer, "another site") {
		t.Errorf("a token from another site got %d %s", status, answer)
	}
}

func TestRoutesReadIdempotencyKey(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	for route, body := range map[string]string{
		"POST /competitions/{competition}/challenges":              `{"name":"%s"}`,
		"POST /challenges/{challenge}/findings":                    `{"title":"%s"}`,
		"POST /challenges/{challenge}/findings/{finding}/verdicts": `{"version":1,"status":"confirmed","note":"%s"}`,
		"POST /challenges/{challenge}/comments":                    `{"text":"%s"}`,
		"POST /challenges/{challenge}/flags":                       `{"text":"%s"}`,
	} {
		by := request{authorization: s.client, idempotencyKey: route}
		if status, answer := s.callAs(t, by, s.ids.Replace(route), fmt.Sprintf(body, "a")); status != http.StatusCreated {
			t.Errorf("%s got %d %s", route, status, answer)
		}
		if status, answer := s.callAs(t, by, s.ids.Replace(route), fmt.Sprintf(body, "b")); status != http.StatusConflict ||
			!strings.Contains(answer, "idempotency_key_reused") {
			t.Errorf("%s with other content got %d %s", route, status, answer)
		}
	}
}
