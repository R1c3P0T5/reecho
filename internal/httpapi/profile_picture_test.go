package httpapi

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func TestPictureKeepsToThoseWhoSeeTheMember(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	// Every other member of the team is in the other team too.
	var team struct{ ID string }
	s.must(t, s.captain, s.ids.Replace("GET /teams/{team}"), "", &team)
	newcomer := s.signUp(t, s.invite(t, s.captain, team.ID, 1).Token, "newcomer")
	pictureOf := func(who *http.Cookie) (userID, route string) {
		var account struct {
			ID      string
			Picture *string
		}
		status, answer := s.call(t, who, "PUT /me/picture", uploadForm("face.png", testPicture(t), ""))
		if err := json.Unmarshal([]byte(answer), &account); err != nil || status != http.StatusOK || account.Picture == nil {
			t.Fatalf("set picture got %d %s", status, answer)
		}
		return account.ID, "GET /users/" + account.ID + "/pictures/" + *account.Picture + "/image"
	}
	memberID, route := pictureOf(newcomer)

	for name, viewer := range map[string]request{
		"the member": {cookie: newcomer}, "a teammate": {cookie: s.teammate}, "an administrator": {cookie: s.admin},
		"a client of the team": {authorization: s.readOnlyClient},
	} {
		if status, answer := s.callAs(t, viewer, route, ""); status != http.StatusOK || answer != testPicture(t) {
			t.Errorf("%s got %d", name, status)
		}
	}
	_, notFound := s.call(t, s.captain, "GET /users/nosuchobject/pictures/"+route[strings.Index(route, "/pictures/")+len("/pictures/"):], "")
	for name, intruder := range map[string]request{
		"an outsider": {cookie: s.outsider}, "a client of another team": {authorization: s.otherTeamClient},
	} {
		if status, answer := s.callAs(t, intruder, route, ""); status != http.StatusNotFound || answer != notFound {
			t.Errorf("%s got %d %s, want 404 %s", name, status, answer, notFound)
		}
	}
	// The content is served only through the user who has it, so nobody reads a picture by its hash.
	var outsider struct{ ID string }
	s.must(t, s.outsider, "GET /me", "", &outsider)
	through := "GET /users/" + outsider.ID + "/pictures/" + route[strings.Index(route, "/pictures/")+len("/pictures/"):]
	if status, _ := s.call(t, s.outsider, through, ""); status != http.StatusNotFound {
		t.Errorf("another user served the picture, %d", status)
	}
	if status, _ := s.call(t, nil, route, ""); status != http.StatusUnauthorized {
		t.Errorf("without a session got %d", status)
	}

	// A removed member keeps the picture, which the former team no longer sees.
	s.must(t, s.captain, s.ids.Replace("DELETE /teams/{team}/members/"+memberID), "", nil)
	if status, _ := s.call(t, s.teammate, route, ""); status != http.StatusNotFound {
		t.Errorf("a former teammate got %d", status)
	}
	s.must(t, newcomer, "DELETE /me/picture", "", nil)
	if status, _ := s.call(t, newcomer, route, ""); status != http.StatusNotFound {
		t.Errorf("a removed picture got %d", status)
	}
}
