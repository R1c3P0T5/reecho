package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
	"testing/iotest"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var codeInCommand = regexp.MustCompile(`"Reecho-Transfer-Code: ([\w-]+)"`)

type transferTool struct {
	Command string
	SavedAs string `json:"saved_as"`
	SHA256  string
}

func codeFrom(t *testing.T, answer string) (code string, result transferTool) {
	t.Helper()
	var envelope struct{ Result transferTool }
	if err := json.Unmarshal([]byte(answer), &envelope); err != nil {
		t.Fatal(err)
	}
	match := codeInCommand.FindStringSubmatch(envelope.Result.Command)
	if match == nil {
		t.Fatalf("no code in %s", answer)
	}
	return match[1], envelope.Result
}

func transferRequest(t *testing.T, method, code string, body io.Reader) *http.Request {
	t.Helper()
	r := httptest.NewRequestWithContext(t.Context(), method, "/api/v1/transfer", body)
	r.Header.Set("Reecho-Transfer-Code", code)
	return r
}

func (s teamServer) transfer(t *testing.T, method, code, body string) (status int, answer string) {
	t.Helper()
	response := httptest.NewRecorder()
	s.ServeHTTP(response, transferRequest(t, method, code, strings.NewReader(body)))
	return response.Code, response.Body.String()
}

func TestTransferCodeWorksOnce(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	upload := s.ids.Replace(`{"challenge":"{challenge}","name":"$(touch x); \"solve.py"}`)
	code, tool := codeFrom(t, mustCallTool(t, client, "upload_attachment", upload))
	if strings.Contains(tool.Command, "touch") {
		t.Errorf("the command holds the name of the file: %s", tool.Command)
	}
	if status, _ := s.transfer(t, http.MethodGet, code, ""); status != http.StatusNotFound {
		t.Errorf("a download with the code of an upload answered %d, want 404", status)
	}
	status, answer := s.transfer(t, http.MethodPut, code, "print(1)")
	var stored storedUpload
	if err := json.Unmarshal([]byte(answer), &stored); err != nil || status != http.StatusCreated || strings.Contains(answer, "touch") {
		t.Fatalf("the upload answered %d %s, want 201 without the name", status, answer)
	}
	if status, _ := s.transfer(t, http.MethodPut, code, "print(2)"); status != http.StatusNotFound {
		t.Errorf("a second upload with the code answered %d, want 404", status)
	}

	answer = mustCallTool(t, client, "download_attachment", `{"attachment":"`+stored.Attachment+`"}`)
	code, tool = codeFrom(t, answer)
	if strings.Contains(tool.Command, "touch") || tool.SavedAs != "attachment-"+stored.Attachment+"-v1" || tool.SHA256 != stored.SHA256 ||
		!strings.Contains(answer, `"name":{"untrusted":"$(touch x); \"solve.py"}`) {
		t.Errorf("download_attachment answered %s", answer)
	}
	if status, _ := s.transfer(t, http.MethodPut, code, "print(2)"); status != http.StatusNotFound {
		t.Errorf("an upload with the code of a download answered %d, want 404", status)
	}
	if status, answer := s.transfer(t, http.MethodGet, code, ""); status != http.StatusOK || answer != "print(1)" {
		t.Errorf("the download answered %d %s", status, answer)
	}
	if status, _ := s.transfer(t, http.MethodGet, code, ""); status != http.StatusNotFound {
		t.Errorf("a second download with the code answered %d, want 404", status)
	}
}

type brokenConnection struct{ *httptest.ResponseRecorder }

var errBroken = errors.New("broken")

func (brokenConnection) Write([]byte) (int, error) { return 0, errBroken }

func TestBrokenTransferCanBeRepeated(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	code, _ := codeFrom(t, mustCallTool(t, client, "download_attachment", s.ids.Replace(`{"attachment":"{attachment}"}`)))
	s.ServeHTTP(brokenConnection{httptest.NewRecorder()}, transferRequest(t, http.MethodGet, code, nil))
	part := transferRequest(t, http.MethodGet, code, nil)
	part.Header.Set("Range", "bytes=0-3")
	s.ServeHTTP(brokenConnection{httptest.NewRecorder()}, part)
	if status, answer := s.transfer(t, http.MethodGet, code, ""); status != http.StatusOK || answer != testPicture(t) {
		t.Errorf("the repeated download answered %d %s", status, answer)
	}

	code, _ = codeFrom(t, mustCallTool(t, client, "download_attachment", s.ids.Replace(`{"attachment":"{attachment}"}`)))
	ranged := transferRequest(t, http.MethodGet, code, nil)
	ranged.Header.Set("Range", "bytes=0-3")
	response := httptest.NewRecorder()
	if s.ServeHTTP(response, ranged); response.Body.String() != testPicture(t) {
		t.Errorf("a download with a range answered %d %s, want the whole file", response.Code, response.Body)
	}

	code, _ = codeFrom(t, mustCallTool(t, client, "upload_attachment", s.ids.Replace(`{"challenge":"{challenge}","name":"solve.py"}`)))
	response = httptest.NewRecorder()
	s.ServeHTTP(response, transferRequest(t, http.MethodPut, code, io.MultiReader(strings.NewReader("print("), iotest.ErrReader(errBroken))))
	if response.Code != http.StatusBadRequest {
		t.Errorf("a broken upload answered %d %s, want 400", response.Code, response.Body)
	}
	if status, answer := s.transfer(t, http.MethodPut, code, "print(1)"); status != http.StatusCreated || !strings.Contains(answer, `"version":1,`) {
		t.Errorf("the repeated upload answered %d %s", status, answer)
	}
}

func TestTransferCodeEndsWithToken(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	var created createdAPIToken
	s.must(t, s.member, s.ids.Replace("POST /teams/{team}/tokens"), `{"name":"short"}`, &created)
	client := connect(t, s, "Bearer "+created.Token)
	download, _ := codeFrom(t, mustCallTool(t, client, "download_attachment", s.ids.Replace(`{"attachment":"{attachment}"}`)))
	upload, _ := codeFrom(t, mustCallTool(t, client, "upload_attachment", s.ids.Replace(`{"challenge":"{challenge}","name":"solve.py"}`)))
	s.must(t, s.member, "DELETE /tokens/"+created.ID, "", nil)
	for method, code := range map[string]string{http.MethodGet: download, http.MethodPut: upload} {
		if status, answer := s.transfer(t, method, code, ""); status != http.StatusNotFound || !strings.Contains(answer, `"unusable_transfer_code"`) {
			t.Errorf("%s with the code of a revoked token answered %d %s", method, status, answer)
		}
	}
}

func TestTransferLeavesEventOfClient(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	code, _ := codeFrom(t, mustCallTool(t, connect(t, s, s.client), "upload_attachment", s.ids.Replace(`{"challenge":"{challenge}","name":"solve.py"}`)))
	if status, answer := s.transfer(t, http.MethodPut, code, "print(1)"); status != http.StatusCreated {
		t.Fatalf("the upload answered %d %s", status, answer)
	}
	var challenge model.Challenge
	s.must(t, s.member, s.ids.Replace("GET /challenges/{challenge}"), "", &challenge)
	for _, attachment := range challenge.Attachments {
		if attachment.Name == "solve.py" && attachment.Current().Actor.Client == nil {
			t.Error("the upload does not name the client")
		}
	}
	if _, events := s.call(t, s.member, s.ids.Replace("GET /challenges/{challenge}/events"), ""); !strings.Contains(events, "solve.py") || strings.Contains(events, code) {
		t.Errorf("the events lack the upload or hold its code: %s", events)
	}
}

func TestTransferCommandNamesServer(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	call := s.ids.Replace(`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"download_attachment","arguments":{"attachment":"{attachment}"}}}`)
	for name, c := range map[string]struct {
		host, scheme, forwardedFor string
		// An empty address is refused.
		want string
	}{
		"direct":                    {host: "192.168.1.5:8080", want: "http://192.168.1.5:8080"},
		"IPv6":                      {host: "[::1]:8080", want: "http://[::1]:8080"},
		"proxy with a scheme":       {host: "ctf.example.com", scheme: "http", forwardedFor: "192.0.2.1", want: "http://ctf.example.com"},
		"proxy without a scheme":    {host: "ctf.example.com", forwardedFor: "192.0.2.1", want: "https://ctf.example.com"},
		"unknown scheme":            {host: "ctf.example.com", scheme: "$(id)", want: "http://ctf.example.com"},
		"host with shell expansion": {host: "$(id).example.com"},
		"host with a quote":         {host: `a";id;"`},
		"no host":                   {},
	} {
		r := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/mcp", strings.NewReader(call))
		r.Host = c.host
		r.Header.Set("Authorization", s.client)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("Accept", "application/json, text/event-stream")
		if c.scheme != "" {
			r.Header.Set("X-Forwarded-Proto", c.scheme)
		}
		if c.forwardedFor != "" {
			r.Header.Set("X-Forwarded-For", c.forwardedFor)
		}
		response := httptest.NewRecorder()
		s.ServeHTTP(response, r)
		answer := response.Body.String()
		if c.want == "" {
			if !strings.Contains(answer, `"isError":true`) || strings.Contains(answer, "id)") || strings.Contains(answer, "curl") {
				t.Errorf("%s answered %s, want a refusal", name, answer)
			}
		} else if !strings.Contains(strings.ReplaceAll(answer, `\`, ""), `"`+c.want+`/api/v1/transfer"`) {
			t.Errorf("%s answered %s, want the address %s", name, answer, c.want)
		}
	}
}

// duringRead runs once, while the upload that reads it is in progress.
type duringRead struct {
	io.Reader
	run func()
}

func (d *duringRead) Read(content []byte) (int, error) {
	if d.run != nil {
		d.run()
		d.run = nil
	}
	return d.Reader.Read(content)
}

func TestConcurrentUploadsWithOneCodeAddOne(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	code, _ := codeFrom(t, mustCallTool(t, connect(t, s, s.client), "upload_attachment", s.ids.Replace(`{"challenge":"{challenge}","name":"solve.py"}`)))
	response := httptest.NewRecorder()
	s.ServeHTTP(response, transferRequest(t, http.MethodPut, code, &duringRead{strings.NewReader("print(1)"), func() {
		if status, answer := s.transfer(t, http.MethodPut, code, "print(2)"); status != http.StatusCreated {
			t.Errorf("the upload that ended first answered %d %s", status, answer)
		}
	}}))
	if response.Code != http.StatusNotFound {
		t.Errorf("the upload that ended second answered %d %s, want 404", response.Code, response.Body)
	}
}

func TestDownloadCodeGivesRequestedVersion(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	client := connect(t, s, s.client)
	var stored storedUpload
	for _, content := range []string{"print(1)", "print(2)"} {
		code, _ := codeFrom(t, mustCallTool(t, client, "upload_attachment", s.ids.Replace(`{"challenge":"{challenge}","name":"solve.py"}`)))
		_, answer := s.transfer(t, http.MethodPut, code, content)
		if err := json.Unmarshal([]byte(answer), &stored); err != nil {
			t.Fatal(err)
		}
	}
	code, tool := codeFrom(t, mustCallTool(t, client, "download_attachment", `{"attachment":"`+stored.Attachment+`","version":1}`))
	if status, answer := s.transfer(t, http.MethodGet, code, ""); answer != "print(1)" || !strings.HasSuffix(tool.SavedAs, "-v1") {
		t.Errorf("version 1 saved as %s answered %d %s", tool.SavedAs, status, answer)
	}
}
