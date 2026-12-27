package httpapi

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
)

// Routes that name no object of a team.
var routesOutsideTeams = map[string]bool{
	"POST /session":    true,
	"DELETE /session":  true,
	"GET /me":          true,
	"PUT /me/password": true,
	"PUT /me/name":     true,
	"POST /teams":      true,
	// It has no team, and TestCTFtimeNeedsSession covers it.
	"GET /ctftime-event": true,
	// TestChangeProfile covers this one.
	"PUT /me/profile": true,
	// TestPictureKeepsToThoseWhoSeeTheMember covers these.
	"PUT /me/picture":                           true,
	"DELETE /me/picture":                        true,
	"GET /users/{user}/pictures/{sha256}/image": true,
	// TestDeletedTeamIsClosed covers these.
	"GET /teams/deleted":         true,
	"POST /teams/{team}/restore": true,
	// TestDeletedCompetitionIsClosed covers this one.
	"POST /competitions/{competition}/restore":       true,
	"POST /invites/lookup":                           true,
	"POST /invites/accept":                           true,
	"GET /system/log":                                true,
	"GET /me/sessions":                               true,
	"DELETE /me/sessions":                            true,
	"DELETE /me/sessions/{session}":                  true,
	"GET /system/users":                              true,
	"POST /system/users/{user}/reset-link":           true,
	"POST /system/users/{user}/disable":              true,
	"POST /system/users/{user}/enable":               true,
	"POST /system/users/{user}/add-administrator":    true,
	"POST /system/users/{user}/remove-administrator": true,
	"POST /system/users/{user}/revoke-api-tokens":    true,
	"POST /password-resets/lookup":                   true,
	"POST /password-resets/use":                      true,
	"GET /system/status":                             true,
	// TestNotificationsKeepToTheirUser covers these.
	"GET /me/notifications":                     true,
	"PUT /me/notifications/{notification}/read": true,
	"PUT /me/notifications/read":                true,
	// TestWriteupsDueKeepToTheirUser covers this.
	"GET /me/writeups-due": true,
	// The code names the object.
	"GET /transfer": true,
	"PUT /transfer": true,
}

// The order matters, because the requests of the team succeed.
var teamRoutes = []struct {
	route       string
	body        string
	captainOnly bool
	noClients   bool
}{
	{route: "GET /teams/{team}"},
	{route: "GET /teams/{team}/claims"},
	{route: "PATCH /teams/{team}", body: `{"handle":"renamed","name":"Renamed","claim_minutes":90}`, captainOnly: true},
	{route: "GET /teams/{team}/invites", captainOnly: true},
	{route: "POST /teams/{team}/invites", body: inviteBody(1), captainOnly: true},
	{route: "DELETE /invites/{invite}", captainOnly: true},
	{route: "GET /teams/{team}/tokens", noClients: true},
	{route: "POST /teams/{team}/tokens", body: `{"name":"laptop"}`, noClients: true},
	{route: "DELETE /tokens/{token}", noClients: true},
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
	{route: "PUT /flags/{flag}/status", body: `{"from":"unsubmitted","to":"rejected","note":"Wrong"}`, noClients: true},
	{route: "POST /challenges/{challenge}/flags", body: `{"text":"EOF{second}"}`},
	{route: "GET /challenges/{challenge}/flags"},
	{route: "PUT /challenges/{challenge}/writeup", body: `{"version":0,"text":"Leak, then overwrite."}`},
	{route: "GET /challenges/{challenge}/writeup"},
	{route: "GET /challenges/{challenge}/writeup/versions"},
	{route: "PUT /challenges/{challenge}/writeup/completion", body: `{"version":1}`, noClients: true},
	{route: "DELETE /challenges/{challenge}/writeup/completion", noClients: true},
	{route: "GET /competitions/{competition}/announcements"},
	{
		route: "POST /competitions/{competition}/announcements",
		body:  `{"text":"Baby pwn is down","challenges":["{challenge}"]}`, noClients: true,
	},
	{route: "PATCH /announcements/{announcement}", body: `{"version":1,"text":"Baby pwn is up"}`, noClients: true},
	{route: "DELETE /announcements/{announcement}", noClients: true},
	{route: "GET /challenges/{challenge}/versions"},
	{route: "GET /challenges/{challenge}/versions/{version}"},
	{route: "POST /challenges/{challenge}/attachments", body: uploadForm("solve.py", "print(1)", "")},
	{route: "GET /attachments/{attachment}/versions/{version}"},
	{route: "GET /attachments/{attachment}/versions/{version}/image"},
	{route: "DELETE /attachments/{attachment}", noClients: true},
	{route: "POST /attachments/{attachment}/restore", noClients: true},
	// Purge takes a deleted file.
	{route: "DELETE /attachments/{attachment}", noClients: true},
	{route: "POST /attachments/{attachment}/purge", noClients: true},
	{route: "GET /teams/{team}/members/{user}/history", noClients: true},
	{route: "PATCH /teams/{team}/members/{user}", body: `{"role":"captain"}`, captainOnly: true},
	{route: "DELETE /teams/{team}/members/{user}", captainOnly: true},
	{route: "GET /teams/{team}/events"},
	{route: "GET /teams/{team}/events?challenge={otherChallenge}"},
	{route: "GET /teams/{team}/competitions"},
	{route: "GET /teams/{team}/ctftime-events", noClients: true},
	// The list above makes event 7 known.
	{route: "GET /teams/{team}/ctftime-events/{number}/logo", noClients: true},
	{route: "PUT /competitions/{competition}/ctftime-logo", body: `{"event":7}`, noClients: true},
	{route: "POST /teams/{team}/competitions", body: `{"handle":"next-ctf","name":"CTF"}`, noClients: true},
	{route: "PATCH /competitions/{competition}", body: `{"version":1,"handle":"renamed","name":"Renamed","starts_at":null,"ends_at":null}`, noClients: true},
	{route: "GET /competitions/{competition}"},
	{route: "PUT /competitions/{competition}/platform", body: ctfdBody("{ctfd}"), captainOnly: true},
	{route: "GET /competitions/{competition}/platform", noClients: true},
	{route: "POST /competitions/{competition}/platform/sync", noClients: true},
	{route: "PUT /competitions/{competition}/platform/accounts/{account}/member", body: `{"user":"{member}"}`, captainOnly: true},
	{route: "DELETE /competitions/{competition}/platform/accounts/{account}/member", captainOnly: true},
	{route: "PUT /challenges/{challenge}/platform-link", body: `{"external_id":"1"}`, noClients: true},
	{route: "DELETE /competitions/{competition}/platform", captainOnly: true},
	{route: "GET /competitions/{competition}/board"},
	{route: "GET /competitions/{competition}/writeups/archive"},
	{route: "GET /competitions/{competition}/writeups/document"},
	{route: "GET /competitions/{competition}/claims"},
	{route: "GET /competitions/{competition}/changes"},
	{route: "POST /competitions/{competition}/challenges", body: `{"name":"Baby pwn"}`},
	{route: "GET /challenges/{challenge}"},
	{route: "PATCH /challenges/{challenge}", body: `{"version":2,"name":"Baby pwn 2"}`},
	{route: "PUT /challenges/{challenge}/state", body: `{"from":"review","to":"solved"}`, noClients: true},
	{route: "GET /challenges/{challenge}/events"},
	{route: "PUT /challenges/{challenge}/writeup/author", body: `{"user":"{member}"}`, noClients: true},
	{route: "DELETE /challenges/{challenge}/writeup/author", noClients: true},
	{route: "DELETE /challenges/{challenge}", captainOnly: true},
	{route: "PUT /competitions/{competition}/logo", body: "{logoForm}", noClients: true},
	{route: "GET /competitions/{competition}/logos/{sha256}/image"},
	{route: "DELETE /competitions/{competition}/logo", noClients: true},
	{route: "DELETE /competitions/{competition}", captainOnly: true},
	{route: "GET /teams/{team}/deleted-competitions", captainOnly: true, noClients: true},
	// Deletes what the routes above use.
	{route: "DELETE /teams/{team}", captainOnly: true},
}

// teamServer has a team with a captain, two members and one of each object but a CTFd connection.
// The claim and the token are the member's.
// Everyone is in another team, whose captain is the system administrator.
type teamServer struct {
	http.Handler
	admin, outsider, captain, member, teammate *http.Cookie
	ids, otherIDs                              *strings.Replacer
	// The owner of each token is the captain, who is a member of the other team.
	client, readOnlyClient, otherTeamClient, otherCompetitionClient string
	database                                                        string
}

func newTeamServer(t *testing.T) teamServer {
	t.Helper()
	return newStoppableTeamServer(t, t.Context())
}

func newStoppableTeamServer(t *testing.T, stopping context.Context) teamServer {
	t.Helper()
	directory := t.TempDir()
	s := teamServer{Handler: New(stopping, newServiceIn(t, directory), false), database: filepath.Join(directory, "reecho.db")}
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
	s.must(t, s.admin, "POST /challenges/"+otherChallenge.ID+"/flags", `{"text":"Others flag"}`, nil)
	s.must(t, s.admin, "PUT /challenges/"+otherChallenge.ID+"/writeup", `{"version":0,"text":"Others solved it"}`, nil)
	s.must(t, s.admin, "POST /competitions/"+otherCompetition.ID+"/announcements",
		`{"text":"Others must wait","challenges":["`+otherChallenge.ID+`"]}`, nil)
	s.must(t, s.admin, "POST /challenges/"+otherChallenge.ID+"/attachments", uploadForm("Others notes", "Others content", ""), nil)
	s.must(t, s.admin, "POST /teams/"+other.ID+"/tokens", `{"name":"Others laptop"}`, nil)
	s.otherTeamClient = s.addClient(t, s.captain, other.ID, `{"name":"Others tablet"}`)
	ctfd := ctfdtest.NewServer(ctfdtest.Challenge{ID: 1, Name: "Synced web", Category: "web", Value: 100, Description: "Log in.", Solved: true})
	t.Cleanup(ctfd.Close)
	ctfd.SetSolves(ctfdtest.Solve{ChallengeID: 1, UserID: 31, User: "Night Owl", At: time.Unix(1_800_000_000, 0)})
	s.must(t, s.admin, "PUT /competitions/"+otherCompetition.ID+"/platform", ctfdBody(ctfd.URL+"/Others"), nil)
	s.must(t, s.admin, "POST /competitions/"+otherCompetition.ID+"/platform/sync", "", nil)
	s.otherIDs = strings.NewReplacer(
		"{team}", other.ID, "{competition}", otherCompetition.ID, "{challenge}", otherChallenge.ID,
	)

	s.must(t, s.captain, "POST /teams", `{"handle":"team","name":"Team"}`, &team)
	invite = s.invite(t, s.captain, team.ID, 3)
	var member model.Account
	s.must(t, s.member, "POST /invites/accept", `{"token":"`+invite.Token+`"}`, &member)
	var teammate model.Account
	s.must(t, s.teammate, "POST /invites/accept", `{"token":"`+invite.Token+`"}`, &teammate)

	var competition model.Competition
	s.must(t, s.member, "POST /teams/"+team.ID+"/competitions", `{"handle":"ctf","name":"CTF"}`, &competition)
	s.must(t, s.member, "PUT /competitions/"+competition.ID+"/logo", uploadForm("logo.png", testPicture(t), ""), nil)
	var secondCompetition model.Competition
	s.must(t, s.member, "POST /teams/"+team.ID+"/competitions", `{"handle":"second","name":"Second CTF"}`, &secondCompetition)
	s.client = s.addClient(t, s.captain, team.ID, `{"name":"writer"}`)
	s.readOnlyClient = s.addClient(t, s.captain, team.ID, `{"name":"reader","read_only":true}`)
	s.otherCompetitionClient = s.addClient(t, s.captain, team.ID, `{"name":"second","competition":"`+secondCompetition.ID+`"}`)
	var challenge model.Challenge
	s.must(t, s.member, "POST /competitions/"+competition.ID+"/challenges", `{"name":"Baby pwn"}`, &challenge)
	// The teammate has a notification in both teams, from a challenge that no test reads the comments of.
	var mentionedOn model.Challenge
	s.must(t, s.member, "POST /competitions/"+secondCompetition.ID+"/challenges", `{"name":"Baby pwn"}`, &mentionedOn)
	for _, id := range []string{otherChallenge.ID, mentionedOn.ID} {
		s.must(t, s.member, "POST /challenges/"+id+"/comments", `{"text":"@`+teammate.Name+` look"}`, nil)
	}

	var claimed model.ClaimedWork
	s.must(t, s.member, "POST /challenges/"+challenge.ID+"/claims", "", &claimed)
	s.must(t, s.member, "POST /challenges/"+challenge.ID+"/findings", `{"title":"Leaks a pointer"}`, nil)
	var flag model.Flag
	s.must(t, s.member, "POST /challenges/"+challenge.ID+"/flags", `{"text":"EOF{first}"}`, &flag)
	s.must(t, s.member, "PUT /challenges/"+challenge.ID+"/state", `{"from":"review","to":"doing"}`, nil)
	var client model.APIToken
	s.must(t, s.member, "POST /teams/"+team.ID+"/tokens", `{"name":"laptop"}`, &client)
	var attachment model.Attachment
	s.must(t, s.member, "POST /challenges/"+challenge.ID+"/attachments", uploadForm("shot.png", testPicture(t), ""), &attachment)

	var announcement model.Announcement
	s.must(t, s.member, "POST /competitions/"+competition.ID+"/announcements", `{"text":"Teams have 5 members"}`, &announcement)

	s.ids = strings.NewReplacer(
		"{team}", team.ID, "{user}", teammate.ID, "{member}", member.ID, "{invite}", invite.ID, "{competition}", competition.ID,
		"{challenge}", challenge.ID, "{otherChallenge}", otherChallenge.ID, "{claim}", claimed.Claim.ID,
		"{finding}", "1", "{verdict}", "3", "{token}", client.ID, "{flag}", flag.ID, "{ctfd}", ctfd.URL,
		"{attachment}", attachment.ID, "{version}", "1", "{announcement}", announcement.ID, "{account}", "31",
		"{logoForm}", uploadForm("logo.png", testPicture(t), ""),
		"{sha256}", fmt.Sprintf("%x", sha256.Sum256([]byte(testPicture(t)))),
		"{number}", "7",
	)
	return s
}

func ctfdBody(url string) string {
	return `{"url":"` + url + `","credential_kind":"token","credential":"` + ctfdtest.Token + `"}`
}

func inviteBody(uses int) string {
	return fmt.Sprintf(`{"uses":%d,"expires_at":%q}`, uses, time.Now().Add(time.Hour).Format(time.RFC3339))
}

func (s teamServer) invite(t *testing.T, by *http.Cookie, teamID string, uses int) (invite createdInvite) {
	t.Helper()
	s.must(t, by, "POST /teams/"+teamID+"/invites", inviteBody(uses), &invite)
	return invite
}

// addAPIToken returns the value of the Authorization header.
func (s teamServer) addClient(t *testing.T, by *http.Cookie, teamID, body string) string {
	t.Helper()
	var client createdAPIToken
	s.must(t, by, "POST /teams/"+teamID+"/tokens", body, &client)
	return "Bearer " + client.Token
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
	return s.callAs(t, request{cookie: by}, route, body)
}

func (s teamServer) callAs(t *testing.T, by request, route, body string) (status int, answer string) {
	t.Helper()
	method, path, _ := strings.Cut(route, " ")
	by.method, by.path, by.body = method, "/api/v1"+path, body
	response := send(t, s, by)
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
// The client of the other team is in use during the test.
var lastUse = regexp.MustCompile(`"last_used_at":("[^"]*"|null)`)

func (s teamServer) otherTeam(t *testing.T) string {
	t.Helper()
	var seen strings.Builder
	for _, path := range []string{
		"/teams/{team}", "/teams/{team}/invites", "/teams/{team}/tokens",
		"/teams/{team}/claims", "/teams/{team}/competitions", "/teams/{team}/events",
		"/challenges/{challenge}", "/challenges/{challenge}/findings/1/revisions",
		"/challenges/{challenge}/flags", "/challenges/{challenge}/writeup",
		"/challenges/{challenge}/writeup/versions",
		"/competitions/{competition}", "/competitions/{competition}/board",
		"/competitions/{competition}/claims", "/competitions/{competition}/changes",
		"/competitions/{competition}/platform", "/competitions/{competition}/announcements",
	} {
		status, answer := s.call(t, s.admin, "GET "+s.otherIDs.Replace(path), "")
		if status != http.StatusOK {
			t.Fatalf("the other team answered %d %s", status, answer)
		}
		seen.WriteString(answer)
	}
	return lastUse.ReplaceAllString(seen.String(), "")
}

func TestTeamRoutesKeepToTheirTeam(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	otherTeam := s.otherTeam(t)
	numbers := strings.NewReplacer("{finding}", "999", "{verdict}", "3", "{version}", "1", "{account}", "999",
		"{sha256}", strings.Repeat("0", 64), "{number}", "7")
	placeholder, inCompetition := regexp.MustCompile(`{\w+}`), regexp.MustCompile(`/{(competition|challenge|claim|flag|attachment|announcement)}`)
	for _, r := range teamRoutes {
		route := s.ids.Replace(r.route)
		missing := placeholder.ReplaceAllString(numbers.Replace(r.route), "nosuchobject")
		r.body = s.ids.Replace(r.body)
		_, notFound := s.call(t, s.captain, missing, r.body)
		intruders := map[string]request{
			"outsider": {cookie: s.outsider}, "administrator": {cookie: s.admin}, "agent of the other team": {authorization: s.otherTeamClient},
		}
		if inCompetition.MatchString(r.route) {
			intruders["agent of another competition"] = request{authorization: s.otherCompetitionClient}
		}
		for name, intruder := range intruders {
			if status, answer := s.callAs(t, intruder, route, r.body); status != http.StatusNotFound || answer != notFound {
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
		want := http.StatusForbidden
		if strings.HasPrefix(route, "GET ") && !r.captainOnly && !r.noClients {
			want = http.StatusOK
		}
		if status, answer := s.callAs(t, request{authorization: s.readOnlyClient}, route, r.body); status != want {
			t.Errorf("%s: read-only client got %d %s, want %d", r.route, status, answer, want)
		}
		if r.captainOnly || r.noClients {
			if status, _ := s.callAs(t, request{authorization: s.client}, route, r.body); status != http.StatusForbidden {
				t.Errorf("%s: client got %d, want 403", r.route, status)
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
	t.Parallel()
	known := map[string]bool{}
	for _, r := range teamRoutes {
		known[r.route] = true
	}
	known[teamStreamRoute] = true
	known[challengePictureRoute] = true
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
	t.Parallel()
	response := send(t, newServer(t), request{method: http.MethodPost, path: "/api/v1/invites/accept", body: `{"token":"any"}`})
	if response.Code != http.StatusUnauthorized {
		t.Errorf("accept without a session or a new account got %d %s", response.Code, response.Body)
	}
}

func TestNewAccountNeedsLogout(t *testing.T) {
	t.Parallel()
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
