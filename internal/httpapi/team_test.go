package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// Routes that name no object of a team.
var routesOutsideTeams = map[string]bool{
	"POST /session":        true,
	"DELETE /session":      true,
	"GET /me":              true,
	"PUT /me/password":     true,
	"PUT /me/name":         true,
	"POST /teams":          true,
	"POST /invites/lookup": true,
	"POST /invites/accept": true,
	"GET /system/log":      true,
}

// The order matters, because the requests of the team succeed.
var teamRoutes = []struct {
	route       string
	body        string
	captainOnly bool
}{
	{route: "GET /teams/{team}"},
	{route: "PATCH /teams/{team}", body: `{"handle":"renamed","name":"Renamed"}`, captainOnly: true},
	{route: "GET /teams/{team}/invites", captainOnly: true},
	{route: "POST /teams/{team}/invites", body: inviteBody(1), captainOnly: true},
	{route: "DELETE /invites/{invite}", captainOnly: true},
	{route: "GET /teams/{team}/agents"},
	{route: "POST /teams/{team}/agents", body: `{"name":"laptop"}`},
	{route: "DELETE /agents/{agent}"},
	{route: "PUT /challenges/{challenge}/assignees/{user}"},
	{route: "DELETE /challenges/{challenge}/assignees/{user}"},
	{route: "POST /challenges/{challenge}/claims", body: `{"note":"Leak libc"}`},
	{route: "POST /claims/{claim}/renew"},
	{route: "POST /claims/{claim}/release", body: `{"result":"Leaked"}`},
	{route: "POST /challenges/{challenge}/findings", body: `{"title":"Second leak","based_on":[1]}`},
	{route: "PATCH /challenges/{challenge}/findings/{finding}", body: `{"version":1,"title":"Leaks the stack"}`},
	{route: "GET /challenges/{challenge}/findings/{finding}/revisions"},
	{
		route: "POST /challenges/{challenge}/findings/{finding}/verdicts",
		body:  `{"version":2,"status":"confirmed","note":"Seen"}`,
	},
	{route: "POST /challenges/{challenge}/findings/{finding}/verdicts/{verdict}/undo"},
	{route: "POST /challenges/{challenge}/comments", body: `{"text":"Works here","finding":1}`},
	{route: "PATCH /teams/{team}/members/{user}", body: `{"role":"captain"}`, captainOnly: true},
	{route: "DELETE /teams/{team}/members/{user}", captainOnly: true},
	{route: "GET /teams/{team}/events"},
	{route: "GET /teams/{team}/events?challenge={otherChallenge}"},
	{route: "GET /teams/{team}/competitions"},
	{route: "POST /teams/{team}/competitions", body: `{"handle":"next-ctf","name":"CTF"}`},
	{route: "PATCH /competitions/{competition}", body: `{"version":1,"handle":"renamed","name":"Renamed","starts_at":null,"ends_at":null}`},
	{route: "GET /competitions/{competition}"},
	{route: "GET /competitions/{competition}/board"},
	{route: "GET /competitions/{competition}/claims"},
	{route: "GET /competitions/{competition}/changes"},
	{route: "POST /competitions/{competition}/challenges", body: `{"name":"Baby pwn"}`},
	{route: "GET /challenges/{challenge}"},
	{route: "PATCH /challenges/{challenge}", body: `{"version":1,"name":"Baby pwn 2"}`},
	{route: "PUT /challenges/{challenge}/state", body: `{"from":"doing","to":"solved"}`},
	{route: "GET /challenges/{challenge}/events"},
	{route: "DELETE /challenges/{challenge}", captainOnly: true},
	{route: "DELETE /competitions/{competition}", captainOnly: true},
}

// teamServer has a team with a captain, two members and one of each object. The claim and the agent are the member's.
// Everyone is in another team, whose captain is the system administrator.
type teamServer struct {
	http.Handler
	admin, outsider, captain, member, teammate *http.Cookie
	ids, otherIDs                              *strings.Replacer
}

func newTeamServer(t *testing.T) teamServer {
	t.Helper()
	s := teamServer{Handler: newServer(t)}
	s.admin = logIn(t, s, adminLogin)
	s.must(t, s.admin, "PUT /me/password", `{"current_password":"`+adminPassword+`","new_password":"second horse"}`, nil)

	var other, team model.Team
	s.must(t, s.admin, "POST /teams", `{"handle":"others","name":"Others"}`, &other)
	invite := s.invite(t, s.admin, other.ID, 5)
	s.outsider = s.signUp(t, invite.Token, "outsider")
	s.captain = s.signUp(t, invite.Token, "captain")
	s.member = s.signUp(t, invite.Token, "member")
	s.teammate = s.signUp(t, invite.Token, "teammate")
	var otherCompetition model.Competition
	var otherChallenge model.Challenge
	s.must(t, s.admin, "POST /teams/"+other.ID+"/competitions", `{"handle":"others-ctf","name":"Others CTF"}`, &otherCompetition)
	s.must(t, s.admin, "POST /competitions/"+otherCompetition.ID+"/challenges", `{"name":"Others pwn"}`, &otherChallenge)
	s.must(t, s.admin, "POST /challenges/"+otherChallenge.ID+"/claims", `{"note":"Others leak"}`, nil)
	s.must(t, s.admin, "POST /challenges/"+otherChallenge.ID+"/findings", `{"title":"Others leak"}`, nil)
	s.must(t, s.admin, "PATCH /challenges/"+otherChallenge.ID+"/findings/1", `{"version":1,"title":"Others leak 2"}`, nil)
	s.must(t, s.admin, "POST /challenges/"+otherChallenge.ID+"/findings/1/verdicts",
		`{"version":2,"status":"confirmed","note":"Others saw it"}`, nil)
	s.must(t, s.admin, "POST /challenges/"+otherChallenge.ID+"/comments", `{"text":"Others agree","finding":1}`, nil)
	s.must(t, s.admin, "POST /teams/"+other.ID+"/agents", `{"name":"Others laptop"}`, nil)
	s.otherIDs = strings.NewReplacer(
		"{team}", other.ID, "{competition}", otherCompetition.ID, "{challenge}", otherChallenge.ID,
	)

	s.must(t, s.captain, "POST /teams", `{"handle":"team","name":"Team"}`, &team)
	invite = s.invite(t, s.captain, team.ID, 3)
	s.must(t, s.member, "POST /invites/accept", `{"token":"`+invite.Token+`"}`, nil)
	var teammate model.Account
	s.must(t, s.teammate, "POST /invites/accept", `{"token":"`+invite.Token+`"}`, &teammate)

	var competition model.Competition
	s.must(t, s.member, "POST /teams/"+team.ID+"/competitions", `{"handle":"ctf","name":"CTF"}`, &competition)
	var challenge model.Challenge
	s.must(t, s.member, "POST /competitions/"+competition.ID+"/challenges", `{"name":"Baby pwn"}`, &challenge)
	// The teammate has an assignment in both teams.
	for _, id := range []string{otherChallenge.ID, challenge.ID} {
		s.must(t, s.member, "PUT /challenges/"+id+"/assignees/"+teammate.ID, "", nil)
	}

	var claimed model.ClaimedWork
	s.must(t, s.member, "POST /challenges/"+challenge.ID+"/claims", "", &claimed)
	s.must(t, s.member, "POST /challenges/"+challenge.ID+"/findings", `{"title":"Leaks a pointer"}`, nil)
	var agent model.Agent
	s.must(t, s.member, "POST /teams/"+team.ID+"/agents", `{"name":"laptop"}`, &agent)

	s.ids = strings.NewReplacer(
		"{team}", team.ID, "{user}", teammate.ID, "{invite}", invite.ID, "{competition}", competition.ID,
		"{challenge}", challenge.ID, "{otherChallenge}", otherChallenge.ID, "{claim}", claimed.Claim.ID,
		"{finding}", "1", "{verdict}", "3", "{agent}", agent.ID,
	)
	return s
}

func inviteBody(uses int) string {
	return fmt.Sprintf(`{"uses":%d,"expires_at":%q}`, uses, time.Now().Add(time.Hour).Format(time.RFC3339))
}

func (s teamServer) invite(t *testing.T, by *http.Cookie, teamID string, uses int) (invite createdInvite) {
	t.Helper()
	s.must(t, by, "POST /teams/"+teamID+"/invites", inviteBody(uses), &invite)
	return invite
}

func (s teamServer) signUp(t *testing.T, token, name string) *http.Cookie {
	t.Helper()
	body := `{"token":"` + token + `","name":"` + name + `","password":"correct horse"}`
	response := send(t, s, request{method: http.MethodPost, path: "/api/v1/invites/accept", body: body})
	if response.Code != http.StatusOK {
		t.Fatalf("sign up of %s answered %d %s", name, response.Code, response.Body)
	}
	return response.Result().Cookies()[0]
}

func (s teamServer) call(t *testing.T, by *http.Cookie, route, body string) (status int, answer string) {
	t.Helper()
	method, path, _ := strings.Cut(route, " ")
	response := send(t, s, request{method: method, path: "/api/v1" + path, body: body, cookie: by})
	return response.Code, response.Body.String()
}

func (s teamServer) must(t *testing.T, by *http.Cookie, route, body string, result any) {
	t.Helper()
	status, answer := s.call(t, by, route, body)
	if status/100 != 2 {
		t.Fatalf("%s answered %d %s", route, status, answer)
	}
	if result == nil {
		return
	}
	if err := json.Unmarshal([]byte(answer), result); err != nil {
		t.Fatal(err)
	}
}

// otherTeam returns everything that the captain of the other team sees.
func (s teamServer) otherTeam(t *testing.T) string {
	t.Helper()
	var seen strings.Builder
	for _, path := range []string{
		"/teams/{team}", "/teams/{team}/invites", "/teams/{team}/agents",
		"/teams/{team}/competitions", "/teams/{team}/events",
		"/challenges/{challenge}", "/challenges/{challenge}/findings/1/revisions",
		"/competitions/{competition}", "/competitions/{competition}/board",
		"/competitions/{competition}/claims", "/competitions/{competition}/changes",
	} {
		status, answer := s.call(t, s.admin, "GET "+s.otherIDs.Replace(path), "")
		if status != http.StatusOK {
			t.Fatalf("the other team answered %d %s", status, answer)
		}
		seen.WriteString(answer)
	}
	return seen.String()
}

func TestTeamRoutesKeepToTheirTeam(t *testing.T) {
	s := newTeamServer(t)
	otherTeam := s.otherTeam(t)
	placeholder := regexp.MustCompile(`{\w+}`)
	numbers := strings.NewReplacer("{finding}", "999", "{verdict}", "3")
	for _, r := range teamRoutes {
		route := s.ids.Replace(r.route)
		missing := placeholder.ReplaceAllString(numbers.Replace(r.route), "nosuchobject")
		_, notFound := s.call(t, s.captain, missing, r.body)
		for name, cookie := range map[string]*http.Cookie{"outsider": s.outsider, "administrator": s.admin} {
			if status, answer := s.call(t, cookie, route, r.body); status != http.StatusNotFound || answer != notFound {
				t.Errorf("%s: %s got %d %s, want 404 %s", r.route, name, status, answer, notFound)
			}
		}
		for _, path := range []string{route, missing} {
			if status, _ := s.call(t, nil, path, r.body); status != http.StatusUnauthorized {
				t.Errorf("%s without a session got %d", path, status)
			}
		}

		allowed := s.member
		if r.captainOnly {
			allowed = s.captain
			if status, _ := s.call(t, s.member, route, r.body); status != http.StatusForbidden {
				t.Errorf("%s: member got %d, want 403", r.route, status)
			}
		}
		status, answer := s.call(t, allowed, route, r.body)
		if status/100 != 2 {
			t.Errorf("%s: allowed role got %d %s", r.route, status, answer)
		}
		// Only the other team has these names and events of the administrator.
		if strings.Contains(answer, "Others") || strings.Contains(answer, `"admin"`) {
			t.Errorf("%s shows objects of the other team in %s", r.route, answer)
		}
		if got := s.otherTeam(t); got != otherTeam {
			t.Fatalf("%s changed the other team from %s to %s", r.route, otherTeam, got)
		}
	}
}

func TestTeamRoutesAreComplete(t *testing.T) {
	known := map[string]bool{}
	for _, r := range teamRoutes {
		known[r.route] = true
	}
	known[teamStreamRoute] = true
	var document struct {
		Paths map[string]map[string]any `json:"paths"`
	}
	response := send(t, newServer(t), request{method: http.MethodGet, path: "/api/v1/openapi.json"})
	if err := json.Unmarshal(response.Body.Bytes(), &document); err != nil || len(document.Paths) == 0 {
		t.Fatalf("read the API document, %v", err)
	}
	for path, operations := range document.Paths {
		for method := range operations {
			route := strings.ToUpper(method) + " " + path
			if !known[route] && !routesOutsideTeams[route] {
				t.Errorf("%s is not in teamRoutes", route)
			}
		}
	}
}

func TestAcceptAfterLogout(t *testing.T) {
	response := send(t, newServer(t), request{method: http.MethodPost, path: "/api/v1/invites/accept", body: `{"token":"any"}`})
	if response.Code != http.StatusUnauthorized {
		t.Errorf("accept without a session or a new account got %d %s", response.Code, response.Body)
	}
}

func TestNewAccountNeedsLogout(t *testing.T) {
	server := newServer(t)
	response := send(t, server, request{
		method: http.MethodPost, path: "/api/v1/invites/accept",
		body:   `{"token":"any","name":"guest","password":"correct horse"}`,
		cookie: logIn(t, server, adminLogin),
	})
	if response.Code != http.StatusConflict {
		t.Errorf("a new account during another login got %d %s", response.Code, response.Body)
	}
}
