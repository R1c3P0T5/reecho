package httpapi

import (
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"path/filepath"
	"strings"
	"testing"
	"testing/iotest"

	"github.com/alexedwards/argon2id"

	"github.com/R1c3P0T5/reecho/internal/databasetest"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const (
	adminPassword = "first correct horse"
	adminLogin    = `{"name":"admin","password":"` + adminPassword + `"}`
)

// A hash of the real cost takes most of the time of a test.
var cheapPasswordHash = &argon2id.Params{Memory: 8, Iterations: 1, Parallelism: 1, SaltLength: 16, KeyLength: 32}

func newServer(t *testing.T) http.Handler {
	t.Helper()
	return New(t.Context(), newService(t), false)
}

func newService(t *testing.T) *service.Service {
	t.Helper()
	return newServiceIn(t, t.TempDir())
}

func newServiceIn(t *testing.T, directory string) *service.Service {
	t.Helper()
	databasetest.Create(t, filepath.Join(directory, "reecho.db"))
	s, err := service.Open(t.Context(), service.Config{
		DatabasePath:  filepath.Join(directory, "reecho.db"),
		KeyPath:       filepath.Join(directory, "server.key"),
		CTFdNetworks:  []netip.Prefix{netip.MustParsePrefix("127.0.0.0/8")},
		AttachmentDir: filepath.Join(directory, "attachments"),
		PasswordHash:  cheapPasswordHash,
		CTFtimeClient: &http.Client{Transport: ctftimeStub{}},
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	if _, err := s.CreateFirstUser(t.Context(), "admin", adminPassword); err != nil {
		t.Fatal(err)
	}
	return s
}

type request struct {
	method, path, body  string
	peer, forwardedFor  string
	cookie              *http.Cookie
	authorization, site string
	idempotencyKey      string
}

func send(t *testing.T, server http.Handler, r request) *httptest.ResponseRecorder {
	t.Helper()
	httpRequest := httptest.NewRequestWithContext(t.Context(), r.method, r.path, strings.NewReader(r.body))
	if r.peer != "" {
		httpRequest.RemoteAddr = r.peer
	}
	if r.forwardedFor != "" {
		httpRequest.Header.Set("X-Forwarded-For", r.forwardedFor)
	}
	if r.cookie != nil {
		httpRequest.AddCookie(r.cookie)
	}
	if r.authorization != "" {
		httpRequest.Header.Set("Authorization", r.authorization)
	}
	if strings.HasPrefix(r.body, "--"+formBoundary) {
		httpRequest.Header.Set("Content-Type", "multipart/form-data; boundary="+formBoundary)
	}
	if r.idempotencyKey != "" {
		httpRequest.Header.Set("Idempotency-Key", r.idempotencyKey)
	}
	if r.site != "" {
		httpRequest.Header.Set("Sec-Fetch-Site", r.site)
	}
	response := httptest.NewRecorder()
	server.ServeHTTP(response, httpRequest)
	return response
}

func logIn(t *testing.T, server http.Handler, body string) *http.Cookie {
	t.Helper()
	response := send(t, server, request{method: http.MethodPost, path: "/api/v1/session", body: body})
	if response.Code != http.StatusOK {
		t.Fatalf("login answered %d %s", response.Code, response.Body)
	}
	return response.Result().Cookies()[0]
}

func TestInvalidLoginBodyIsNotEchoed(t *testing.T) {
	t.Parallel()
	server := newServer(t)
	for _, body := range []string{
		`{"name":"admin","password":"hunter2"`,
		`{"name":"admin","password":["hunter2"]}`,
		`{"name":"admin","password":"x","hunter2":1}`,
		`"hunter2"`,
	} {
		response := send(t, server, request{method: http.MethodPost, path: "/api/v1/session", body: body})
		got := response.Body.String()
		if response.Code/100 != 4 || !strings.HasPrefix(got, `{"error":{"code":`) || strings.Contains(got, "hunter2") {
			t.Errorf("%s answered %d %s", body, response.Code, got)
		}
	}
}

func TestBrokenBodyIsClientError(t *testing.T) {
	t.Parallel()
	body := io.MultiReader(strings.NewReader("{"), iotest.ErrReader(io.ErrUnexpectedEOF))
	response := httptest.NewRecorder()
	newServer(t).ServeHTTP(response, httptest.NewRequest(http.MethodPost, "/api/v1/session", body))
	if response.Code != http.StatusBadRequest {
		t.Errorf("a body that breaks off answered %d %s", response.Code, response.Body)
	}
}

func TestLoginHidesUnknownNames(t *testing.T) {
	t.Parallel()
	server := newServer(t)
	answer := func(name string) string {
		body := `{"name":"` + name + `","password":"not the password"}`
		response := send(t, server, request{method: http.MethodPost, path: "/api/v1/session", body: body})
		return http.StatusText(response.Code) + response.Body.String()
	}
	if known, unknown := answer("admin"), answer("nobody"); known != unknown {
		t.Errorf("known name answered %s, unknown name %s", known, unknown)
	}
}

func TestLogOutEndsSession(t *testing.T) {
	t.Parallel()
	server := newServer(t)
	me := request{method: http.MethodGet, path: "/api/v1/me", cookie: logIn(t, server, adminLogin)}
	if response := send(t, server, me); response.Code != http.StatusOK {
		t.Fatalf("/me answered %d %s", response.Code, response.Body)
	}
	send(t, server, request{method: http.MethodDelete, path: "/api/v1/session", cookie: me.cookie})
	if response := send(t, server, me); response.Code != http.StatusUnauthorized {
		t.Errorf("the old cookie answered %d after logout", response.Code)
	}
}

func TestLoginLimitCountsClients(t *testing.T) {
	t.Parallel()
	const proxy, remote = "127.0.0.1:40000", "203.0.113.7:40000"
	server := newServer(t)
	attempt := func(peer, forwardedFor string) int {
		return send(t, server, request{
			method: http.MethodPost, path: "/api/v1/session", body: "{", peer: peer, forwardedFor: forwardedFor,
		}).Code
	}
	for range attemptsPerMinute {
		attempt(proxy, "198.51.100.1")
		attempt(remote, "")
	}
	if code := attempt(proxy, "198.51.100.1"); code != http.StatusTooManyRequests {
		t.Errorf("a client behind the proxy got %d after the limit", code)
	}
	for _, path := range []string{"/invites/lookup", "/invites/accept"} {
		response := send(t, server, request{method: http.MethodPost, path: "/api/v1" + path, body: "{}", peer: remote})
		if response.Code != http.StatusTooManyRequests {
			t.Errorf("%s got %d after the limit", path, response.Code)
		}
	}
	if code := attempt(proxy, "198.51.100.2"); code == http.StatusTooManyRequests {
		t.Error("one client behind the proxy locked out another")
	}
	if code := attempt(remote, "198.51.100.3"); code != http.StatusTooManyRequests {
		t.Errorf("a remote client got %d after the limit by forging X-Forwarded-For", code)
	}
}
