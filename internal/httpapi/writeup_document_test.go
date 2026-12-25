package httpapi

import (
	"net/http"
	"net/http/httptest"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// The addresses of pictures, which alone differ between the document and the archive.
var pictureDestination = regexp.MustCompile(`(!\[[^\]]*\])\([^)]*\)`)

func TestWriteupDocumentHoldsArchiveText(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	picture := testPicture(t)
	post := httptest.NewRequestWithContext(t.Context(), http.MethodPost,
		s.ids.Replace("/api/v1/challenges/{challenge}/attachments"),
		strings.NewReader(uploadForm("Screen shot.png", picture, "team")))
	post.Header.Set("Content-Type", "multipart/form-data; boundary="+formBoundary)
	post.AddCookie(s.member)
	response := httptest.NewRecorder()
	s.ServeHTTP(response, post)
	if response.Code != http.StatusCreated {
		t.Fatalf("the upload answered %d %s", response.Code, response.Body)
	}
	text := "![a](<Screen shot.png>)\n\n<details>\nnot closed\n\n[^1]: note"
	s.must(t, s.member, s.ids.Replace("PUT /challenges/{challenge}/writeup"), `{"version":0,"text":`+strconv.Quote(text)+`}`, nil)
	s.must(t, s.member, s.ids.Replace("PUT /challenges/{challenge}/state"), `{"from":"doing","to":"solved"}`, nil)
	var second model.Challenge
	s.must(t, s.member, s.ids.Replace("POST /competitions/{competition}/challenges"),
		`{"name":"RSA","category":"crypto","description":"<p>Factor <b>n</b>.</p>"}`, &second)
	s.must(t, s.member, "PUT /challenges/"+second.ID+"/writeup", `{"version":0,"text":"# Steps"}`, nil)
	s.must(t, s.member, "PUT /challenges/"+second.ID+"/state", `{"from":"open","to":"solved"}`, nil)
	// An unsolved writeup is in neither.
	var third model.Challenge
	s.must(t, s.member, s.ids.Replace("POST /competitions/{competition}/challenges"), `{"name":"Later"}`, &third)
	s.must(t, s.member, "PUT /challenges/"+third.ID+"/writeup", `{"version":0,"text":"Not yet."}`, nil)

	var document model.WriteupDocument
	s.must(t, s.member, s.ids.Replace("GET /competitions/{competition}/writeups/document"), "", &document)
	joined := document.Contents
	var shown []model.DocumentPicture
	for _, section := range document.Sections {
		joined += section.CategoryHeading + "\n<a id=\"" + section.Anchor + "\"></a>\n" + section.Text
		shown = append(shown, section.Pictures...)
	}
	address := s.ids.Replace("/api/v1/competitions/{competition}/writeups/archive")
	archived := unzipped(t, send(t, s, request{method: http.MethodGet, path: address, cookie: s.member}).Body.String())["ctf/writeups.md"]
	withoutAddresses := func(text string) string { return pictureDestination.ReplaceAllString(text, "$1()") }
	if got, want := withoutAddresses(joined), withoutAddresses(archived); got != want {
		t.Errorf("the document is %q, want %q", got, want)
	}
	if len(shown) != 1 || !strings.Contains(joined, "![a]("+shown[0].Address+")") {
		t.Fatalf("the document shows %+v in %q", shown, joined)
	}
	served := send(t, s, request{method: http.MethodGet, path: shown[0].Address, cookie: s.member})
	if served.Code != http.StatusOK || served.Body.String() != picture {
		t.Errorf("the address of the picture answered %d", served.Code)
	}
}
