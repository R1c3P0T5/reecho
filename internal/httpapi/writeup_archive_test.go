package httpapi

import (
	"archive/zip"
	"image"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// unzipped returns the content of each file of the archive by its path.
func unzipped(t *testing.T, content string) map[string]string {
	t.Helper()
	archive, err := zip.NewReader(strings.NewReader(content), int64(len(content)))
	if err != nil {
		t.Fatal(err)
	}
	files := map[string]string{}
	for _, file := range archive.File {
		reader, err := file.Open()
		if err != nil {
			t.Fatal(err)
		}
		text, err := io.ReadAll(reader)
		if err != nil {
			t.Fatal(err)
		}
		lower := strings.ToLower(file.Name)
		if _, taken := files[lower]; taken {
			t.Errorf("the archive holds %q twice, ignoring case", file.Name)
		}
		files[lower] = string(text)
	}
	return files
}

func TestWriteupArchive(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	s.must(t, s.member, s.ids.Replace("PUT /challenges/{challenge}/writeup"), `{"version":0,"text":"# Baby\n\n`+"```"+`\nunclosed"}`, nil)
	s.must(t, s.member, s.ids.Replace("PUT /challenges/{challenge}/state"), `{"from":"doing","to":"solved"}`, nil)
	want := map[string]string{
		"ctf/writeups.md": "# CTF\n\n| Category | Challenge | Points | Solver |\n| --- | --- | ---: | --- |\n|  | [Baby pwn](#reecho-1) |  | member |\n\n" +
			"## Uncategorized\n\n<a id=\"reecho-1\"></a>\n\n### Baby pwn\n\n> member\n\n#### Baby\n\n```\nunclosed\n```\n",
		"ctf/baby-pwn/readme.md": "# CTF\n\n## Uncategorized\n\n### Baby pwn\n\n> member\n\n#### Baby\n\n```\nunclosed\n```\n",
	}
	for i, c := range []struct{ category, name, directory string }{
		{"../..", "../../etc/passwd", "ctf/category/etc-passwd"},
		{`C:\`, `..\..\boot.ini`, "ctf/c/boot-ini"},
		{"Web", "Login", "ctf/web/login"},
		{"web", "LOGIN!", "ctf/web/login-2"},
		{"", "web", "ctf/web-2"},
		{"", "CON", "ctf/con_"},
		{"", "...", "ctf/challenge"},
		{"", "<b>[x](y)</b>", "ctf/b-x-y-b"},
		{"<b>", "COM\u00b9", "ctf/b/com\u00b9_"},
		// The same letter, composed and not. The board lists the second spelling first.
		{"", "caf\u00e9", "ctf/caf\u00e9-2"},
		{"", "cafe\u0301", "ctf/caf\u00e9"},
		{"", strings.Repeat("旗", 100), "ctf/" + strings.Repeat("旗", 33)},
	} {
		var challenge model.Challenge
		body := `{"category":` + strconv.Quote(c.category) + `,"name":` + strconv.Quote(c.name) + `}`
		s.must(t, s.member, s.ids.Replace("POST /competitions/{competition}/challenges"), body, &challenge)
		text := "writeup " + strconv.Itoa(i) + "\n"
		s.must(t, s.member, "PUT /challenges/"+challenge.ID+"/writeup", `{"version":0,"text":`+strconv.Quote(text)+`}`, nil)
		want[c.directory+"/readme.md"] = text
	}

	response := send(t, s, request{method: http.MethodGet, path: s.ids.Replace("/api/v1/competitions/{competition}/writeups/archive"), cookie: s.member})
	if response.Code != http.StatusOK || response.Header().Get("Cache-Control") != "no-store" ||
		response.Header().Get("Content-Disposition") != `attachment; filename=ctf-writeups.zip` {
		t.Fatalf("the archive answered %d with the headers %v", response.Code, response.Header())
	}
	files := unzipped(t, response.Body.String())
	for path, text := range want {
		got, held := files[path]
		if !held {
			t.Errorf("the archive lacks %q", path)
		} else if text != "" && !strings.HasSuffix(got, text) {
			t.Errorf("%q holds %q, want it to end in %q", path, got, text)
		}
	}
	for path, text := range files {
		if _, wanted := want[path]; !wanted {
			t.Errorf("the archive holds %q", path)
		}
		if strings.Contains(text, "Others") {
			t.Errorf("%q shows the other team: %q", path, text)
		}
	}
	// A name in the collected document is text, not a link or HTML.
	if collected := files["ctf/writeups.md"]; strings.Contains(collected, "<b>") {
		t.Errorf("the collected document is %q", collected)
	}
}

func TestWriteupArchiveHoldsShownPictures(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	var picture strings.Builder
	if err := png.Encode(&picture, image.NewGray(image.Rect(0, 0, 30, 20))); err != nil {
		t.Fatal(err)
	}
	upload := s.ids.Replace("/api/v1/challenges/{challenge}/attachments")
	for name, source := range map[string]string{"Screen shot.png": "team", "heap.png": "team", "unshown.png": "team", "given.png": "challenge"} {
		post := httptest.NewRequestWithContext(t.Context(), http.MethodPost, upload, strings.NewReader(uploadForm(name, picture.String(), source)))
		post.Header.Set("Content-Type", "multipart/form-data; boundary="+formBoundary)
		post.AddCookie(s.member)
		response := httptest.NewRecorder()
		s.ServeHTTP(response, post)
		if response.Code != http.StatusCreated {
			t.Fatalf("the upload of %s answered %d %s", name, response.Code, response.Body)
		}
	}
	text := "![a](<Screen shot.png>) ![b](./heap.png) ![c](given.png)\n\n`![d](unshown.png)`\n\n```\n![e](unshown.png)\n```"
	s.must(t, s.member, s.ids.Replace("PUT /challenges/{challenge}/writeup"), `{"version":0,"text":`+strconv.Quote(text)+`}`, nil)
	s.must(t, s.member, s.ids.Replace("PUT /challenges/{challenge}/state"), `{"from":"doing","to":"solved"}`, nil)

	address := s.ids.Replace("/api/v1/competitions/{competition}/writeups/archive")
	files := unzipped(t, send(t, s, request{method: http.MethodGet, path: address, cookie: s.member}).Body.String())
	for _, name := range []string{"screen-shot.png", "heap.png"} {
		if files["ctf/baby-pwn/"+name] != picture.String() {
			t.Errorf("the archive lacks %s", name)
		}
	}
	if len(files) != 4 {
		t.Errorf("the archive holds %d files", len(files))
	}
	if got, want := files["ctf/baby-pwn/readme.md"], strings.Replace(text, "<Screen shot.png>", "Screen-shot.png", 1); !strings.HasSuffix(got, want+"\n") {
		t.Errorf("the writeup is %q, want %q", got, want)
	}
	collected := files["ctf/writeups.md"]
	for _, link := range []string{"![a](Baby-pwn/Screen-shot.png)", "![b](Baby-pwn/heap.png)", "![c](given.png)", "`![d](unshown.png)`"} {
		if !strings.Contains(collected, link) {
			t.Errorf("the collected document lacks %q: %q", link, collected)
		}
	}
}
