package httpapi

import (
	"context"
	"encoding/json"
	"image"
	"image/png"
	"io"
	"mime"
	"mime/multipart"
	"net"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const formBoundary = "boundary-of-test-form"

// uploadForm puts the source after the file. An empty source is left out.
func uploadForm(name, content, source string) string {
	var body strings.Builder
	form := multipart.NewWriter(&body)
	_ = form.SetBoundary(formBoundary)
	file, _ := form.CreateFormFile("file", name)
	_, _ = io.WriteString(file, content)
	if source != "" {
		_ = form.WriteField("source", source)
	}
	_ = form.Close()
	return body.String()
}

func (s teamServer) download(t *testing.T, by request, attachment model.Attachment, version int) *httptest.ResponseRecorder {
	t.Helper()
	by.method = http.MethodGet
	by.path = "/api/v1/attachments/" + attachment.ID + "/versions/" + strconv.Itoa(version)
	return send(t, s, by)
}

func TestUploadForm(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := s.ids.Replace("POST /challenges/{challenge}/attachments")
	upload := func(by request, body string) (int, model.Attachment) {
		t.Helper()
		by.method, by.path, by.body = http.MethodPost, "/api/v1"+strings.TrimPrefix(route, "POST "), body
		response := send(t, s, by)
		var attachment model.Attachment
		if err := json.Unmarshal(response.Body.Bytes(), &attachment); err != nil && response.Code/100 == 2 {
			t.Fatal(err)
		}
		return response.Code, attachment
	}

	if status, attachment := upload(request{cookie: s.member}, uploadForm("libc.so", "libc", "challenge")); status != http.StatusCreated ||
		attachment.Source != model.SourceChallenge {
		t.Errorf("a source after the file answered %d with the source %q", status, attachment.Source)
	}
	if status, attachment := upload(request{authorization: s.client}, uploadForm("libc.so", "patched", "challenge")); status != http.StatusCreated ||
		attachment.Source != model.SourceTeam {
		t.Errorf("a client added a file from the organizers: %d with the source %q", status, attachment.Source)
	}
	if status, _ := upload(request{cookie: s.member}, uploadForm("libc.so", "libc", "challenge")); status != http.StatusOK {
		t.Errorf("the content of the current version answered %d, want 200", status)
	}
	twoFiles := strings.Replace(uploadForm("a", "1", ""), "--"+formBoundary+"--", strings.TrimSuffix(uploadForm("b", "2", ""), "\r\n"), 1)
	for name, c := range map[string]struct {
		body string
		want int
	}{
		"no file":                             {strings.Replace(uploadForm("a", "1", ""), `name="file"`, `name="other"`, 1), http.StatusUnprocessableEntity},
		"unknown field":                       {strings.Replace(uploadForm("a", "1", "team"), `name="source"`, `name="other"`, 1), http.StatusUnprocessableEntity},
		"two files":                           {twoFiles, http.StatusUnprocessableEntity},
		"unknown source":                      {uploadForm("a", "1", "organizers"), http.StatusUnprocessableEntity},
		"JSON":                                {`{"file":"a"}`, http.StatusUnsupportedMediaType},
		"broken form":                         {strings.TrimSuffix(uploadForm("a", "1", ""), "--"+formBoundary+"--\r\n"), http.StatusBadRequest},
		"line break in the name of a browser": {uploadForm("a%0D%0Ab", "1", ""), http.StatusUnprocessableEntity},
	} {
		if status, _ := upload(request{cookie: s.member}, c.body); status != c.want {
			t.Errorf("%s answered %d, want %d", name, status, c.want)
		}
	}
	if _, attachment := upload(request{cookie: s.member}, uploadForm("quo%22te%20.txt", "1", "")); attachment.Name != `quo"te%20.txt` {
		t.Errorf("the name from a browser became %q", attachment.Name)
	}
	var challenge model.Challenge
	s.must(t, s.member, s.ids.Replace("GET /challenges/{challenge}"), "", &challenge)
	var names []string
	for _, attachment := range challenge.Attachments {
		names = append(names, string(attachment.Source)+" "+attachment.Name)
	}
	if want := "challenge libc.so, team libc.so, team quo\"te%20.txt, team shot.png"; strings.Join(names, ", ") != want {
		t.Errorf("the challenge has the files %q, want %q", names, want)
	}
}

func TestUploadIsRefusedBeforeItsForm(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	noFile := strings.Replace(uploadForm("a", "1", ""), `name="file"`, `name="other"`, 1)
	for name, c := range map[string]struct {
		by   request
		want int
	}{
		"no login": {request{}, http.StatusUnauthorized}, "outsider": {request{cookie: s.outsider}, http.StatusNotFound},
	} {
		if status, answer := s.callAs(t, c.by, s.ids.Replace("POST /challenges/{challenge}/attachments"), noFile); status != c.want {
			t.Errorf("%s: a form without a file answered %d %s, want %d", name, status, answer, c.want)
		}
	}
}

func TestUploadFormHasLimit(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	// Everything before the first boundary is ignored, so only the limit of the body stops it.
	mebibyte := strings.Repeat(strings.Repeat("x", 1022)+"\r\n", 1024)
	parts := []io.Reader{}
	for range (service.MaxAttachmentBytes + maxUploadFormBytes) >> 20 {
		parts = append(parts, strings.NewReader(mebibyte))
	}
	body := io.MultiReader(append(parts, strings.NewReader(uploadForm("a", "1", "")))...)
	upload := httptest.NewRequest(http.MethodPost, s.ids.Replace("/api/v1/challenges/{challenge}/attachments"), body)
	upload.Header.Set("Content-Type", "multipart/form-data; boundary="+formBoundary)
	upload.Header.Set("Authorization", s.client)
	response := httptest.NewRecorder()
	s.ServeHTTP(response, upload)
	if response.Code != http.StatusRequestEntityTooLarge || !strings.Contains(response.Body.String(), `"file_too_large"`) {
		t.Errorf("a form over the limit answered %d %s", response.Code, response.Body)
	}
}

func TestIncompleteUploadIsRefused(t *testing.T) {
	stopping, stop := context.WithCancel(t.Context())
	defer stop()
	s := newStoppableTeamServer(t, stopping)
	server := httptest.NewServer(s)
	t.Cleanup(server.Close)
	start := func(form string) net.Conn {
		upload := httptest.NewRequest(http.MethodPost, s.ids.Replace("/api/v1/challenges/{challenge}/attachments"), nil)
		upload.Header.Set("Content-Type", "multipart/form-data; boundary="+formBoundary)
		upload.Header.Set("Authorization", s.client)
		return sendIncomplete(t, server, upload, form)
	}
	form := uploadForm("cut.bin", "content", "")

	disconnected := start(form)
	if err := disconnected.(*net.TCPConn).CloseWrite(); err != nil {
		t.Fatal(err)
	}
	if status := answerWithin(t, disconnected, transferStopTimeout); status != http.StatusBadRequest {
		t.Errorf("an upload without its last bytes was answered %d, want 400", status)
	}

	complete, refused := start(form), start(strings.Replace(form, `name="file"`, `name="other"`, 1))
	time.Sleep(100 * time.Millisecond)
	stop()
	deadline, cancel := context.WithTimeout(t.Context(), 2*transferStopTimeout)
	defer cancel()
	if err := server.Config.Shutdown(deadline); err != nil {
		t.Errorf("stop with uploads that lack their last bytes, %v", err)
	}
	if status := answerWithin(t, complete, transferStopTimeout); status != http.StatusServiceUnavailable {
		t.Errorf("the stopped upload was answered %d, want 503", status)
	}
	if status := answerWithin(t, refused, transferStopTimeout); status != http.StatusUnprocessableEntity {
		t.Errorf("the refused upload was answered %d, want 422", status)
	}
	if _, answer := s.call(t, s.member, s.ids.Replace("GET /challenges/{challenge}"), ""); strings.Contains(answer, "cut.bin") {
		t.Error("the challenge has the file of an incomplete upload")
	}
}

func TestDownloadIsNeverShownByBrowser(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := s.ids.Replace("POST /challenges/{challenge}/attachments")
	for _, name := range []string{"page.html", `a"; filename="b.html`, "題目 (1).svg"} {
		var attachment model.Attachment
		const content = "<script>alert(1)</script>"
		s.must(t, s.member, route, uploadForm(name, content, ""), &attachment)
		response := s.download(t, request{cookie: s.member}, attachment, 1)
		header := response.Header()
		disposition, parameters, err := mime.ParseMediaType(header.Get("Content-Disposition"))
		if response.Code != http.StatusOK || response.Body.String() != content {
			t.Errorf("%q: the download answered %d %s", name, response.Code, response.Body)
		}
		if err != nil || disposition != "attachment" || parameters["filename"] != name {
			t.Errorf("%q: Content-Disposition is %q, %v", name, header.Get("Content-Disposition"), err)
		}
		if header.Get("Content-Type") != "application/octet-stream" || header.Get("X-Content-Type-Options") != "nosniff" {
			t.Errorf("%q: a browser may show the download, %v", name, header)
		}
	}
}

func testPicture(t *testing.T) string {
	t.Helper()
	var picture strings.Builder
	if err := png.Encode(&picture, image.NewGray(image.Rect(0, 0, 30, 20))); err != nil {
		t.Fatal(err)
	}
	return picture.String()
}

func TestOnlyPictureIsShown(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	path := "/api/v1" + s.ids.Replace("/attachments/{attachment}/versions/{version}/image")
	show := func(path, etag string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(http.MethodGet, path, nil)
		r.AddCookie(s.member)
		if etag != "" {
			r.Header.Set("If-None-Match", etag)
		}
		response := httptest.NewRecorder()
		s.ServeHTTP(response, r)
		return response
	}

	shown := show(path, "")
	if shown.Code != http.StatusOK || shown.Body.String() != testPicture(t) {
		t.Errorf("the picture answered %d", shown.Code)
	}
	for name, want := range map[string]string{
		"Content-Type": "image/png", "X-Content-Type-Options": "nosniff",
		"Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin",
		"Content-Disposition": "attachment; filename=shot.png", "Cache-Control": "private, no-cache",
	} {
		if got := shown.Header().Get(name); got != want {
			t.Errorf("%s is %q, want %q", name, got, want)
		}
	}

	var page model.Attachment
	s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/attachments"),
		uploadForm("page.png", "<script>alert(1)</script>", ""), &page)
	if status := show("/api/v1/attachments/"+page.ID+"/versions/1/image", "").Code; status != http.StatusNotFound {
		t.Errorf("a page named as a picture answered %d, want 404", status)
	}

	etag := shown.Header().Get("ETag")
	if status := show(path, etag).Code; status != http.StatusNotModified {
		t.Errorf("a picture that the browser has answered %d, want 304", status)
	}
	var member model.Account
	s.must(t, s.member, "GET /me", "", &member)
	s.must(t, s.captain, s.ids.Replace("DELETE /teams/{team}/members/")+member.ID, "", nil)
	if status := show(path, etag).Code; status != http.StatusNotFound {
		t.Errorf("after the membership, a picture that the browser has answered %d, want 404", status)
	}
}

func TestDownloadDoesNotWaitForBody(t *testing.T) {
	s := newTeamServer(t)
	server := httptest.NewServer(s)
	t.Cleanup(server.Close)
	var attachment model.Attachment
	s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/attachments"), uploadForm("a", "1", ""), &attachment)
	download := httptest.NewRequest(http.MethodGet, "/api/v1/attachments/"+attachment.ID+"/versions/1", nil)
	download.Header.Set("Authorization", s.client)
	if status := answerWithin(t, sendIncomplete(t, server, download, ""), transferStopTimeout); status != http.StatusBadRequest {
		t.Errorf("a download that announces a body was answered %d, want 400", status)
	}
}

func TestUploadOutlastsReadTimeout(t *testing.T) {
	const readTimeout = 200 * time.Millisecond
	s := newTeamServer(t)
	server := httptest.NewUnstartedServer(s)
	server.Config.ReadTimeout = readTimeout
	server.Start()
	t.Cleanup(server.Close)

	form := uploadForm("slow.bin", strings.Repeat("x", 300), "")
	body, sender := io.Pipe()
	go func() {
		for part := range strings.SplitSeq(form, "x") {
			_, _ = io.WriteString(sender, part+"x")
			time.Sleep(readTimeout / 100)
		}
		_ = sender.Close()
	}()
	upload, err := http.NewRequestWithContext(t.Context(), http.MethodPost,
		server.URL+s.ids.Replace("/api/v1/challenges/{challenge}/attachments"), body)
	if err != nil {
		t.Fatal(err)
	}
	upload.Header.Set("Content-Type", "multipart/form-data; boundary="+formBoundary)
	upload.Header.Set("Authorization", s.client)
	response, err := http.DefaultClient.Do(upload)
	if err != nil {
		t.Fatalf("an upload that takes longer than the read timeout failed, %v", err)
	}
	defer func() { _ = response.Body.Close() }()
	if response.StatusCode != http.StatusCreated {
		answer, _ := io.ReadAll(response.Body)
		t.Errorf("an upload that takes longer than the read timeout answered %d %s", response.StatusCode, answer)
	}
}

func TestDeadlineSparesCompleteUpload(t *testing.T) {
	const content = "complete"
	const idle = 100 * time.Millisecond
	canceled := make(chan error, 1)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body := &uploadBody{ReadCloser: r.Body, stopping: t.Context(), deadline: &transferDeadline{
			set: http.NewResponseController(w).SetReadDeadline, idle: idle,
		}}
		body.deadline.extend()
		if _, err := io.ReadFull(body, make([]byte, len(content))); err != nil {
			t.Error(err)
		}
		// The caller extends the deadline after it has written the content to disk.
		body.deadline.extend()
		time.Sleep(3 * idle)
		canceled <- r.Context().Err()
	}))
	t.Cleanup(server.Close)
	response, err := http.Post(server.URL, "application/octet-stream", strings.NewReader(content)) //nolint:noctx // a test server
	if err != nil {
		t.Fatal(err)
	}
	_ = response.Body.Close()
	if err := <-canceled; err != nil {
		t.Errorf("the deadline ended the request of a complete upload, %v", err)
	}
}

func TestStopEndsTransfers(t *testing.T) {
	stopping, stop := context.WithCancel(t.Context())
	defer stop()
	s := newStoppableTeamServer(t, stopping)
	// More than the socket buffers hold, so that a client that does not read keeps the download running.
	var attachment model.Attachment
	s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/attachments"),
		uploadForm("large.bin", strings.Repeat("x", 32<<20), ""), &attachment)
	server := httptest.NewServer(s)
	t.Cleanup(server.Close)
	start := func(method, path string, body io.Reader) *http.Request {
		r, err := http.NewRequestWithContext(t.Context(), method, server.URL+"/api/v1"+path, body)
		if err != nil {
			t.Fatal(err)
		}
		r.Header.Set("Authorization", s.client)
		return r
	}

	download, err := http.DefaultClient.Do(start(http.MethodGet, "/attachments/"+attachment.ID+"/versions/1", nil))
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = download.Body.Close() }()

	body, sender := io.Pipe()
	upload := start(http.MethodPost, s.ids.Replace("/challenges/{challenge}/attachments"), body)
	upload.Header.Set("Content-Type", "multipart/form-data; boundary="+formBoundary)
	uploaded := make(chan string, 1)
	go func() {
		response, err := http.DefaultClient.Do(upload)
		if err != nil {
			t.Errorf("the running upload got no answer, %v", err)
			uploaded <- ""
			return
		}
		defer func() { _ = response.Body.Close() }()
		answer, _ := io.ReadAll(response.Body)
		uploaded <- string(answer)
	}()
	// The client keeps less than this in its buffer.
	form := uploadForm("cut.bin", strings.Repeat("x", 1<<20), "")
	if _, err := io.WriteString(sender, form[:len(form)/2]); err != nil {
		t.Fatal(err)
	}

	stop()
	deadline, cancel := context.WithTimeout(t.Context(), 2*transferStopTimeout)
	defer cancel()
	if err := server.Config.Shutdown(deadline); err != nil {
		t.Errorf("stop with a running upload and download, %v", err)
	}
	if answer := <-uploaded; !strings.Contains(answer, `"server_stopping"`) {
		t.Errorf("the running upload was answered %q, want server_stopping", answer)
	}
	if _, answer := s.call(t, s.member, s.ids.Replace("GET /challenges/{challenge}"), ""); strings.Contains(answer, "cut.bin") {
		t.Error("the challenge has the file of an upload that the stop cut off")
	}
}
