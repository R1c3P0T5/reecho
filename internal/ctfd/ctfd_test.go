package ctfd

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"slices"
	"strings"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/outbound"
)

const (
	maxResponseBytes = 64 * 1024
	// No test waits for it, and a loaded machine stays below it.
	timeLimit = time.Minute
)

func newClient() *Client {
	return &Client{HTTP: outbound.NewClient(outbound.Options{
		AllowedNetworks:  []netip.Prefix{netip.MustParsePrefix("127.0.0.0/8")},
		Timeout:          timeLimit,
		MaxResponseBytes: maxResponseBytes,
	})}
}

func tokenSource(server *ctfdtest.Server) Source {
	return Source{URL: server.URL, Kind: Token, Secret: ctfdtest.Token}
}

func fixtures() []ctfdtest.Challenge {
	return []ctfdtest.Challenge{
		{
			ID: 1, Name: "Baby pwn", Category: "pwn", Value: 100, Description: "Overflow the buffer.",
			Connection: "nc pwn.example 1337", Solved: true,
			Files: []string{"/files/0a1b2c/baby-pwn.tar.gz"},
			Hints: []ctfdtest.Hint{
				{ID: 11, Title: "Where to look", Cost: 0, Content: "Read main().", Unlocked: true},
				{ID: 12, Title: "The offset", Cost: 50, Content: "It is 72."},
			},
		},
		{ID: 2, Name: "Warm-up", Category: "misc", Value: 50, Description: "Read the rules."},
		{ID: 3, Name: "Sequel", Category: "pwn", Value: 500, Locked: true},
		{ID: 4, Name: "RSA", Category: "crypto", Value: 200},
		{ID: 5, Name: "Login", Category: "web", Value: 150},
	}
}

func TestSnapshotReadsEveryPage(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	server.Paginate(2)

	for _, source := range []Source{tokenSource(server), {URL: server.URL, Kind: Session, Secret: ctfdtest.Session}} {
		snapshot, err := newClient().Snapshot(t.Context(), source)
		if err != nil {
			t.Fatal(err)
		}
		if len(snapshot.Challenges) != 5 || snapshot.Skipped != 0 {
			t.Fatalf("%s: read %d challenges and skipped %d, want 5 and 0", source.Kind, len(snapshot.Challenges), snapshot.Skipped)
		}
		first, locked := snapshot.Challenges[0], snapshot.Challenges[2]
		if first.Name != "Baby pwn" || first.Points != 100 || !first.Solved || first.Detail == nil {
			t.Fatalf("%s: the first challenge is %+v", source.Kind, first)
		}
		detail := first.Detail
		if detail.Description != "Overflow the buffer." || detail.Connection != "nc pwn.example 1337" ||
			len(detail.Files) != 1 || detail.Files[0].Name != "baby-pwn.tar.gz" || detail.Files[0].Path != "/files/0a1b2c/baby-pwn.tar.gz" {
			t.Errorf("%s: the first detail is %+v", source.Kind, detail)
		}
		if len(detail.Hints) != 2 || detail.Hints[0].Content == nil || *detail.Hints[0].Content != "Read main()." ||
			detail.Hints[1].Content != nil || detail.Hints[1].Cost != 50 {
			t.Errorf("%s: the hints are %+v", source.Kind, detail.Hints)
		}
		if !locked.Locked || locked.Detail != nil || server.Opened(3) != 0 {
			t.Errorf("%s: the locked challenge is %+v, opened %d times", source.Kind, locked, server.Opened(3))
		}
	}
	if writes := server.Writes(); len(writes) > 0 {
		t.Errorf("the client sent %v", writes)
	}
}

func TestFailureNamesItsReason(t *testing.T) {
	elsewhere := 0
	other := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { elsewhere++ }))
	defer other.Close()
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()

	respond := func(status int, contentType, body string) func(http.ResponseWriter, *http.Request) bool {
		return func(w http.ResponseWriter, _ *http.Request) bool {
			w.Header().Set("Content-Type", contentType)
			w.Header().Set("Retry-After", "120")
			w.Header().Set("Location", other.URL+"/login")
			w.WriteHeader(status)
			_, _ = io.WriteString(w, body)
			return true
		}
	}
	for _, test := range []struct {
		name     string
		source   Source
		override func(http.ResponseWriter, *http.Request) bool
		account  Reason
		snapshot Reason
	}{
		{name: "wrong token", source: Source{URL: server.URL, Kind: Token, Secret: "ctfd_wrong"}, account: CredentialRejected, snapshot: CredentialRejected},
		{name: "ended session", source: Source{URL: server.URL, Kind: Session, Secret: "ended"}, account: CredentialRejected, snapshot: CredentialRejected},
		{name: "proxy 403", override: respond(http.StatusForbidden, "text/html", ctfdtest.Refusal), account: Forbidden, snapshot: Forbidden},
		{name: "page instead of JSON", override: respond(http.StatusOK, "text/html", ctfdtest.Refusal), account: UnexpectedResponse, snapshot: UnexpectedResponse},
		{name: "failure as JSON", override: respond(http.StatusOK, "application/json", `{"success":false,"errors":{}}`), account: UnexpectedResponse, snapshot: UnexpectedResponse},
		{name: "other JSON", override: respond(http.StatusOK, "application/json", `{"success":true,"data":"none"}`), account: UnexpectedResponse, snapshot: UnexpectedResponse},
		{name: "null", override: respond(http.StatusOK, "application/json", `{"success":true,"data":null}`), account: UnexpectedResponse, snapshot: UnexpectedResponse},
		{name: "redirect", override: respond(http.StatusFound, "text/html", ""), account: Redirected, snapshot: Redirected},
		{name: "rate limit", override: respond(http.StatusTooManyRequests, "text/html", ""), account: RateLimited, snapshot: RateLimited},
		{name: "server error", override: respond(http.StatusBadGateway, "text/html", ""), account: ServerError, snapshot: ServerError},
		{
			name:     "large response",
			override: respond(http.StatusOK, "application/json", `{"success":true,"data":"`+strings.Repeat("a", maxResponseBytes)+`"}`),
			account:  TooLarge, snapshot: TooLarge,
		},
	} {
		source := test.source
		if source.URL == "" {
			source = tokenSource(server)
		}
		server.Override(test.override)
		_, accountErr := newClient().Account(t.Context(), source)
		_, snapshotErr := newClient().Snapshot(t.Context(), source)
		for call, want := range map[string]struct {
			err    error
			reason Reason
		}{"Account": {accountErr, test.account}, "Snapshot": {snapshotErr, test.snapshot}} {
			failure, ok := errors.AsType[*Error](want.err)
			if !ok || failure.Reason != want.reason {
				t.Errorf("%s: %s got %v, want %s", test.name, call, want.err, want.reason)
				continue
			}
			if strings.Contains(failure.Error(), source.Secret) || strings.Contains(failure.Error(), "Forbidden</h1>") {
				t.Errorf("%s: %s shows the credential or the page in %q", test.name, call, failure.Error())
			}
			if test.name == "rate limit" && failure.RetryAfter != 2*time.Minute {
				t.Errorf("rate limit: %s waits %s, want 2m", call, failure.RetryAfter)
			}
		}
	}
	if elsewhere > 0 {
		t.Errorf("%d requests followed a redirect to another server", elsewhere)
	}
}

func TestForbiddenChallengeIsSkipped(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	server.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != "/api/v1/challenges/2" {
			return false
		}
		http.Error(w, ctfdtest.Refusal, http.StatusNotFound)
		return true
	})
	snapshot, err := newClient().Snapshot(t.Context(), tokenSource(server))
	if err != nil {
		t.Fatal(err)
	}
	if snapshot.Skipped != 1 || snapshot.Challenges[1].Detail != nil || snapshot.Challenges[3].Detail == nil {
		t.Errorf("skipped %d challenges of %+v, want only the second", snapshot.Skipped, snapshot.Challenges)
	}
}

// onPath answers the requests for one path with the handler.
func onPath(path string, handler http.HandlerFunc) func(http.ResponseWriter, *http.Request) bool {
	return func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != path {
			return false
		}
		handler(w, r)
		return true
	}
}

func respondWith(status int, body string) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(status)
		_, _ = io.WriteString(w, body)
	}
}

func TestErrorOmitsResponseText(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = listener.Close() }()
	go func() {
		for {
			connection, err := listener.Accept()
			if err != nil {
				return
			}
			lines := bufio.NewReader(connection)
			for {
				line, err := lines.ReadString('\n')
				if err != nil || line == "\r\n" {
					break
				}
				// net/http quotes a header line without a colon in its error.
				if sent, ok := strings.CutPrefix(line, "Authorization: "); ok {
					_, _ = io.WriteString(connection, "HTTP/1.1 200 OK\r\n"+sent+"\r\n")
				}
			}
			_ = connection.Close()
		}
	}()
	source := Source{URL: "http://" + listener.Addr().String(), Kind: Token, Secret: "ctfd_made_up_token"}
	_, err = newClient().Account(t.Context(), source)
	if failure, ok := errors.AsType[*Error](err); !ok || failure.Reason != Unreachable {
		t.Fatalf("a response that is not HTTP got %v", err)
	}
	if text := fmt.Sprintf("%v %+v %#v", err, err, errors.Unwrap(err)); strings.Contains(text, source.Secret) {
		t.Errorf("the error shows the credential: %s", text)
	}
}

func TestAccountNeedsTeamOnlyWhereCTFdDoes(t *testing.T) {
	redirect := func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, "/team", http.StatusFound) }
	for name, test := range map[string]struct {
		path     string
		override http.HandlerFunc
		isNeeded bool
	}{
		"while the CTF runs": {isNeeded: true},
		"before the start":   {path: "/api/v1/challenges", override: redirect, isNeeded: true},
		"in user mode":       {path: "/api/v1/teams/me", override: respondWith(http.StatusNotFound, ctfdtest.Refusal)},
		"as administrator":   {path: "/api/v1/challenges", override: respondWith(http.StatusOK, `{"success":true,"data":[]}`)},
	} {
		server := ctfdtest.NewServer(fixtures()...)
		defer server.Close()
		server.LeaveTeam()
		if test.override != nil {
			server.Override(onPath(test.path, test.override))
		}
		account, err := newClient().Account(t.Context(), tokenSource(server))
		failure, isFailure := errors.AsType[*Error](err)
		if test.isNeeded && (!isFailure || failure.Reason != TeamRequired) || !test.isNeeded && (err != nil || account != ctfdtest.AccountName) {
			t.Errorf("%s: an account without a team got %q, %v", name, account, err)
		}
	}
}

func TestSnapshotIsNeverAnonymous(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	// CTFd with public challenges shows them to a session that has ended, with nothing solved.
	server.Override(onPath("/api/v1/users/me", respondWith(http.StatusForbidden, ctfdtest.Refusal)))
	_, err := newClient().Snapshot(t.Context(), Source{URL: server.URL, Kind: Session, Secret: ctfdtest.Session})
	if failure, ok := errors.AsType[*Error](err); !ok || failure.Reason != CredentialRejected {
		t.Errorf("a snapshot without an account got %v", err)
	}
}

func TestBrokenChallengeIsSkipped(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	broken := map[string]http.HandlerFunc{
		"/api/v1/challenges/2": respondWith(http.StatusInternalServerError, ctfdtest.Refusal),
		"/api/v1/challenges/4": respondWith(http.StatusOK, `{"success":true,"data":{"hints":[{"id":1,"cost":1.5}]}}`),
	}
	some := func(w http.ResponseWriter, r *http.Request) bool {
		handler, isBroken := broken[r.URL.Path]
		if isBroken {
			handler(w, r)
		}
		return isBroken
	}
	server.Override(some)
	snapshot, err := newClient().Snapshot(t.Context(), tokenSource(server))
	if err != nil {
		t.Fatal(err)
	}
	if snapshot.Skipped != 2 || snapshot.Challenges[1].Detail != nil || snapshot.Challenges[0].Detail == nil {
		t.Errorf("skipped %d challenges of %+v, want the second and fourth", snapshot.Skipped, snapshot.Challenges)
	}

	// These say that the server or the credential fails, not the challenge.
	for status, want := range map[int]Reason{
		http.StatusTooManyRequests: RateLimited, http.StatusUnauthorized: CredentialRejected,
		http.StatusBadGateway: ServerError, http.StatusServiceUnavailable: ServerError, http.StatusGatewayTimeout: ServerError,
	} {
		server.Override(onPath("/api/v1/challenges/2", respondWith(status, ctfdtest.Refusal)))
		_, err := newClient().Snapshot(t.Context(), tokenSource(server))
		if failure, ok := errors.AsType[*Error](err); !ok || failure.Reason != want {
			t.Errorf("a snapshot with status %d for one challenge got %v", status, err)
		}
	}
	server.Override(onPath("/api/v1/challenges/2", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Retry-After", "1800")
		w.WriteHeader(http.StatusInternalServerError)
	}))
	_, err = newClient().Snapshot(t.Context(), tokenSource(server))
	if failure, ok := errors.AsType[*Error](err); !ok || failure.RetryAfter != 30*time.Minute {
		t.Errorf("a snapshot with a challenge that asks to wait got %v", err)
	}

	server.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if !strings.HasPrefix(r.URL.Path, "/api/v1/challenges/") {
			return false
		}
		w.WriteHeader(http.StatusInternalServerError)
		return true
	})
	_, err = newClient().Snapshot(t.Context(), tokenSource(server))
	if failure, ok := errors.AsType[*Error](err); !ok || failure.Reason != ServerError {
		t.Errorf("a snapshot without any challenge shown got %v", err)
	}
}

func TestRepeatedPageIsUnexpectedResponse(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	requests := 0
	server.Override(onPath("/api/v1/challenges", func(w http.ResponseWriter, _ *http.Request) {
		requests++
		_, _ = io.WriteString(w, `{"success":true,"data":[{"id":1}],"meta":{"pagination":{"next":1}}}`)
	}))
	_, err := newClient().Snapshot(t.Context(), tokenSource(server))
	if failure, ok := errors.AsType[*Error](err); !ok || failure.Reason != UnexpectedResponse || requests != 1 {
		t.Errorf("a list whose next page is the same page got %v after %d requests", err, requests)
	}
}

func TestMissingIDIsUnexpectedResponse(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	server.Override(onPath("/api/v1/challenges", respondWith(http.StatusOK, `{"success":true,"data":[{"name":"Baby pwn"}]}`)))
	_, err := newClient().Snapshot(t.Context(), tokenSource(server))
	if failure, ok := errors.AsType[*Error](err); !ok || failure.Reason != UnexpectedResponse {
		t.Errorf("a list of challenges without IDs got %v", err)
	}
}

func TestSnapshotIsBounded(t *testing.T) {
	long := strings.Repeat("長", maxTextBytes)
	hints := []ctfdtest.Hint{
		{ID: 1, Title: "First", Content: long, Unlocked: true}, {ID: 1, Title: "Again"}, {ID: 2, Title: "Second"},
	}
	server := ctfdtest.NewServer(ctfdtest.Challenge{ID: 1, Name: "Long", Description: long, Hints: hints})
	defer server.Close()
	client := &Client{HTTP: outbound.NewClient(outbound.Options{
		AllowedNetworks: []netip.Prefix{netip.MustParsePrefix("127.0.0.0/8")}, Timeout: timeLimit,
		MaxResponseBytes: 4 * 1024 * 1024,
	})}
	snapshot, err := client.Snapshot(t.Context(), tokenSource(server))
	if err != nil {
		t.Fatal(err)
	}
	detail := snapshot.Challenges[0].Detail
	if len(detail.Description) > maxTextBytes || !utf8.ValidString(detail.Description) || len(*detail.Hints[0].Content) > maxTextBytes {
		t.Errorf("the description has %d bytes, want at most %d", len(detail.Description), maxTextBytes)
	}
	if len(detail.Hints) != 2 || detail.Hints[0].Title != "First" {
		t.Errorf("a hint ID twice gave %+v", detail.Hints)
	}

	var many []ctfdtest.Challenge
	for id := range int64(maxSnapshotBytes/(3*1024*1024) + 2) {
		many = append(many, ctfdtest.Challenge{ID: id + 1, Name: "Large", Description: strings.Repeat("a", 3*1024*1024)})
	}
	server.SetChallenges(many...)
	_, err = client.Snapshot(t.Context(), tokenSource(server))
	if failure, ok := errors.AsType[*Error](err); !ok || failure.Reason != TooLarge {
		t.Errorf("a snapshot of more than %d bytes got %v", maxSnapshotBytes, err)
	}

	many = nil
	for id := range int64(maxSnapshotFiles/maxFiles + 1) {
		many = append(many, ctfdtest.Challenge{ID: id + 1, Name: "Many files", Files: slices.Repeat([]string{handoutPath}, maxFiles)})
	}
	server.SetChallenges(many...)
	_, err = client.Snapshot(t.Context(), tokenSource(server))
	if failure, ok := errors.AsType[*Error](err); !ok || failure.Reason != TooLarge {
		t.Errorf("a snapshot of more than %d files got %v", maxSnapshotFiles, err)
	}
}

type panicking struct{ path string }

func (p panicking) RoundTrip(r *http.Request) (*http.Response, error) {
	if strings.HasPrefix(r.URL.Path, p.path) {
		panic("made-up failure")
	}
	return http.DefaultTransport.RoundTrip(r)
}

func TestPanicOfOneRequestIsAnError(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	client := &Client{HTTP: &http.Client{Transport: panicking{"/api/v1/challenges/"}}}
	if _, err := client.Snapshot(t.Context(), tokenSource(server)); err == nil || !strings.Contains(err.Error(), "panicked") {
		t.Errorf("a panic while a challenge is read got %v", err)
	}
}

// CTFd has /teams/me/solves only in team mode.
func TestSolvesInUserMode(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	server.UseUserMode()
	server.SetSolves(ctfdtest.Solve{ChallengeID: 1, UserID: 31, User: "solo", At: time.Unix(1_800_000_000, 0)})
	solves, err := newClient().Solves(t.Context(), tokenSource(server))
	if err != nil || len(solves) != 1 || solves[0].Account != "solo" || solves[0].At == nil {
		t.Errorf("the solves are %+v, %v", solves, err)
	}
}
