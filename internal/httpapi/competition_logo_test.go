package httpapi

import (
	"net/http"
	"testing"
)

func TestLogoRouteServesOnlyItsLogo(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	other := s.otherIDs.Replace("/competitions/{competition}")
	s.must(t, s.admin, "PUT "+other+"/logo", uploadForm("logo.png", testPicture(t)+"other", ""), nil)

	// Else any team would read content of another by its hash.
	route := "GET " + other + s.ids.Replace("/logos/{sha256}/image")
	if status, _ := s.call(t, s.admin, route, ""); status != http.StatusNotFound {
		t.Errorf("a competition served content that is not its logo, %d", status)
	}
}
