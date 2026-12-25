package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
)

// challengePictureRoute needs a sync, so it is not among teamRoutes.
const challengePictureRoute = "GET /challenges/{challenge}/pictures/{sha256}/image"

func TestChallengePictureKeepsToItsTeam(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	host := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(testPicture(t)))
	}))
	t.Cleanup(host.Close)
	s.syncFrom(t, ctfdtest.Challenge{ID: 1, Name: "Pictured", Description: "![clue](" + host.URL + "/clue.png)"})
	id := s.challengeNamed(t, "Pictured")
	var challenge model.Challenge
	s.must(t, s.member, "GET /challenges/"+id, "", &challenge)
	if len(challenge.Pictures) != 1 {
		t.Fatalf("the challenge has %d pictures, want 1", len(challenge.Pictures))
	}
	route := func(challengeID string) string {
		return "GET /challenges/" + challengeID + "/pictures/" + challenge.Pictures[0].SHA256 + "/image"
	}

	if status, answer := s.call(t, s.member, route(id), ""); status != http.StatusOK || answer != testPicture(t) {
		t.Errorf("a member got %d", status)
	}
	// The collected writeups show the picture of the description by the same route.
	s.must(t, s.member, "PUT /challenges/"+id+"/writeup", `{"version":0,"text":"Read the clue."}`, nil)
	s.must(t, s.member, "PUT /challenges/"+id+"/state", `{"from":"open","to":"solved"}`, nil)
	var document model.WriteupDocument
	s.must(t, s.member, s.ids.Replace("GET /competitions/{competition}/writeups/document"), "", &document)
	if len(document.Sections) != 1 || len(document.Sections[0].Pictures) != 1 ||
		document.Sections[0].Pictures[0].Address != "/api/v1"+strings.TrimPrefix(route(id), "GET ") {
		t.Errorf("the document is %+v", document.Sections)
	}
	_, notFound := s.call(t, s.captain, route("nosuchobject"), "")
	for name, intruder := range map[string]request{
		"outsider": {cookie: s.outsider}, "administrator": {cookie: s.admin},
		"agent of the other team":      {authorization: s.otherTeamClient},
		"agent of another competition": {authorization: s.otherCompetitionClient},
	} {
		if status, answer := s.callAs(t, intruder, route(id), ""); status != http.StatusNotFound || answer != notFound {
			t.Errorf("%s got %d %s, want 404 %s", name, status, answer, notFound)
		}
	}
	// The content is served only through a challenge that has it, so no team reads another's by its hash.
	other := s.ids.Replace("{otherChallenge}")
	if status, _ := s.call(t, s.admin, route(other), ""); status != http.StatusNotFound {
		t.Errorf("the challenge of another team served the picture, %d", status)
	}
	if status, _ := s.call(t, nil, route(id), ""); status != http.StatusUnauthorized {
		t.Errorf("without a session got %d", status)
	}
}
