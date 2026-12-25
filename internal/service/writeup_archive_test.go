package service

import (
	"archive/zip"
	"bytes"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestUnreadablePictureLeavesNoArchive(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	archive := &WriteupArchive{service: s, competitionID: emptyCompetition(t, s), files: []archivedFile{
		{path: "ctf/pwn/README.md", text: "![heap](heap.png)"},
		{path: "ctf/pwn/heap.png", picture: "no hash"},
	}}
	var written bytes.Buffer
	if err := archive.WriteZip(t.Context(), &written); err == nil {
		t.Error("the unreadable picture went unnoticed")
	}
	if _, err := zip.NewReader(bytes.NewReader(written.Bytes()), int64(written.Len())); err == nil {
		t.Error("the incomplete zip opens")
	}
}

func TestMissingPictureIsLeftOut(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	archive := &WriteupArchive{service: s, competitionID: emptyCompetition(t, s), files: []archivedFile{
		{path: "ctf/pwn/heap.png", picture: strings.Repeat("0", 64)},
		{path: "ctf/pwn/README.md", text: "![heap](heap.png)"},
	}}
	var written bytes.Buffer
	if err := archive.WriteZip(t.Context(), &written); err != nil {
		t.Fatal(err)
	}
	read, err := zip.NewReader(bytes.NewReader(written.Bytes()), int64(written.Len()))
	if err != nil {
		t.Fatal(err)
	}
	if len(read.File) != 1 || read.File[0].Name != "ctf/pwn/README.md" {
		t.Errorf("the archive holds %d files", len(read.File))
	}
}

func solved(name string, writeup string) writtenChallenge {
	at := time.Now()
	return writtenChallenge{
		Challenge: model.Challenge{
			ChallengeSummary: model.ChallengeSummary{ID: name, Name: name, State: model.StateSolved},
		},
		writeup: model.Writeup{Text: writeup, At: &at},
	}
}

func collected(t *testing.T, challenges ...writtenChallenge) string {
	t.Helper()
	files, err := archivedFiles(t.Context(), "ctf", "CTF", challenges)
	if err != nil {
		t.Fatal(err)
	}
	return files[0].text
}

func TestCollectedLabelsStayApart(t *testing.T) {
	t.Parallel()
	text := "![a][shot] [Shot] [shot][] see[^1] [out]\n\n[shot]: heap.png\n[^1]: note\n\n1. > [out]: /x"
	document := collected(t, solved("a", text), solved("b", text))
	for _, n := range []string{"1", "2"} {
		want := strings.NewReplacer("N", n).Replace(
			"![a][shot-N] [Shot][Shot-N] [shot][shot-N] see[^1-N] [out][out-N]\n\n[shot-N]: heap.png\n[^1-N]: note\n\n1. > [out-N]: /x")
		if !strings.Contains(document, want) {
			t.Errorf("the collected document lacks %q: %q", want, document)
		}
	}
}

func TestCollectedDocumentLayout(t *testing.T) {
	t.Parallel()
	loose, crypto := solved("a|b", "# Steps"), solved("RSA", "Factor it.")
	crypto.Category, crypto.Author, crypto.Connection = "crypto", "kumo", "nc rsa.example 1337"
	crypto.Points = new(int64(200))
	crypto.Description = "Primes\r===\r\rTwo of them."
	document := collected(t, loose, crypto)
	want := `# CTF

| Category | Challenge | Points | Solver |
| --- | --- | ---: | --- |
| crypto | [RSA](#reecho-1) | 200 |  |
|  | [a\|b](#reecho-2) |  |  |

## crypto

<a id="reecho-1"></a>

### RSA

Author: kumo · 200 pts

> #### Primes
>
> Two of them.
>
> ` + "```" + `
> nc rsa.example 1337
> ` + "```" + `

Factor it.

## Uncategorized

<a id="reecho-2"></a>

### a\|b

#### Steps
`
	if document != want {
		t.Errorf("the collected document is %q, want %q", document, want)
	}
}

func TestTwoPicturesWithOneName(t *testing.T) {
	t.Parallel()
	challenge := solved("a", "![ours](heap.png)")
	challenge.Description = "![theirs](/files/1/heap.png)"
	challenge.Pictures = []model.ChallengePicture{{Address: "/files/1/heap.png", SHA256: "aa", Format: "png"}}
	challenge.pictures = map[string]storedPicture{"heap.png": {name: "heap.png", hash: "bb", format: "png"}}
	files, err := archivedFiles(t.Context(), "ctf", "CTF", []writtenChallenge{challenge})
	if err != nil {
		t.Fatal(err)
	}
	pictures := map[string]string{}
	for _, file := range files {
		if file.picture != "" {
			pictures[file.path] = file.picture
		}
	}
	if len(pictures) != 2 || pictures["ctf/a/heap.png"] != "aa" || pictures["ctf/a/heap-2.png"] != "bb" {
		t.Errorf("the archive holds the pictures %v", pictures)
	}
	for i, directory := range []string{"a/", ""} {
		for _, want := range []string{"![theirs](" + directory + "heap.png)", "![ours](" + directory + "heap-2.png)"} {
			if !strings.Contains(files[i].text, want) {
				t.Errorf("%s lacks %s: %s", files[i].path, want, files[i].text)
			}
		}
	}
}

func TestSolverOfChallenge(t *testing.T) {
	t.Parallel()
	by := func(name string) model.Actor { return model.Actor{User: model.UserIdentity{Name: name}} }
	ended := time.Now()
	challenge := model.Challenge{
		ChallengeSummary: model.ChallengeSummary{State: model.StateSolved, Claims: []model.Claim{
			{Actor: by("early"), EndedAt: new(ended.Add(-time.Hour))},
			{Actor: by("last"), EndedAt: &ended},
		}},
		Flags: []model.Flag{
			{Actor: by("wrong"), Status: model.FlagRejected},
			{Actor: by("first"), Status: model.FlagAccepted},
			{Actor: by("second"), Status: model.FlagAccepted},
		},
	}
	if solver, _ := recordedSolver(challenge); solver.Name != "first" {
		t.Errorf("with accepted flags the solver is %q", solver.Name)
	}
	challenge.Flags = challenge.Flags[:1]
	if solver, _ := recordedSolver(challenge); solver.Name != "last" {
		t.Errorf("without one the solver is %q", solver.Name)
	}
	challenge.State = model.StateOpen
	if shown, author := solverOf(challenge, nil, nil); shown != (model.Solver{}) || author != nil {
		t.Error("an unsolved challenge has a solver")
	}
}

func TestOneWriteupArchiveForEachAccount(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	first, err := s.WriteupArchive(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.WriteupArchive(t.Context(), captain, challenge.CompetitionID); !errors.Is(err, ErrArchiveRunning) {
		t.Errorf("a second archive got %v", err)
	}
	first.Close()
	again, err := s.WriteupArchive(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	again.Close()
}

func TestPictureAddresses(t *testing.T) {
	t.Parallel()
	replace := func(address string) (string, bool) {
		_, named := namedPicture(map[string]bool{"a b.png": true}, address)
		return "new", named
	}
	for text, want := range map[string]string{
		"![x](<a b.png>)":                      "![x](new)",
		"![heap [1]](<a b.png>)":               "![heap [1]](new)",
		"[note]: a%20b.png shows the heap":     "[note]: a%20b.png shows the heap",
		"![x](a%20b.png \"title\")":            "![x](new \"title\")",
		"![x](<a&#32;b.png>) ![y](a%20b.png)":  "![x](new) ![y](new)",
		"[shot]: <./a b.png>":                  "[shot]: new",
		"`` ` ![x](<a b.png>) ``":              "`` ` ![x](<a b.png>) ``",
		"\\![x](<a b.png>)":                    "\\![x](<a b.png>)",
		"text\n\n    ![x](<a b.png>)":          "text\n\n    ![x](<a b.png>)",
		"`a\n` ![x](<a b.png>) `":              "`a\n` ![x](new) `",
		"`a\n![x](<a b.png>)`":                 "`a\n![x](<a b.png>)`",
		"~~~\n![x](<a b.png>)\n~~~":            "~~~\n![x](<a b.png>)\n~~~",
		"- item\n\n    ![x](<a b.png>)":        "- item\n\n    ![x](new)",
		"- [m]: a%20b.png\n> [n]: a%20b.png":   "- [m]: new\n> [n]: new",
		"[m]:\n<a b.png>\r\n![x](\na%20b.png)": "[m]:\nnew\r\n![x](\nnew)",
	} {
		if got := replacePictureAddresses(text, replace); got != want {
			t.Errorf("%q became %q, want %q", text, got, want)
		}
	}
}

// emptyCompetition is for an archive that a test builds itself.
func emptyCompetition(t *testing.T, s *Service) string {
	t.Helper()
	captain := addUser(t, s, "captain")
	return addCompetition(t, s, captain, addTeam(t, s, captain)).ID
}
