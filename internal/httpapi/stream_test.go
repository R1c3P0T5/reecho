package httpapi

import (
	"bufio"
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const teamStreamRoute = "GET /teams/{team}/stream"

// Far below heartbeatInterval, which would hide a missed signal.
const streamPatience = 5 * time.Second

// listen closes the server after the streams, because closing waits for them.
func listen(t *testing.T, handler http.Handler) *httptest.Server {
	t.Helper()
	server := httptest.NewServer(handler)
	t.Cleanup(server.Close)
	return server
}

// openStream returns the lines of the stream. The channel closes when the server ends the stream.
func openStream(t *testing.T, server *httptest.Server, cookie *http.Cookie, path string) <-chan string {
	t.Helper()
	return reconnectStream(t, server, cookie, path, "")
}

func reconnectStream(t *testing.T, server *httptest.Server, cookie *http.Cookie, path, lastEventID string) <-chan string {
	t.Helper()
	header := http.Header{"Cookie": {cookie.Name + "=" + cookie.Value}}
	if lastEventID != "" {
		header.Set("Last-Event-ID", lastEventID)
	}
	return openStreamWith(t, server, header, path)
}

func openStreamWith(t *testing.T, server *httptest.Server, header http.Header, path string) <-chan string {
	t.Helper()
	request, err := http.NewRequestWithContext(t.Context(), http.MethodGet, server.URL+"/api/v1"+path, nil)
	if err != nil {
		t.Fatal(err)
	}
	request.Header = header
	response, err := server.Client().Do(request)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = response.Body.Close() })
	if response.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(response.Body)
		t.Fatalf("the stream answered %d %s", response.StatusCode, body)
	}
	lines := make(chan string, 1000)
	go func() {
		defer close(lines)
		for scanner := bufio.NewScanner(response.Body); scanner.Scan(); {
			lines <- scanner.Text()
		}
	}()
	return lines
}

// readUntil returns the lines up to the one with the text.
func readUntil(t *testing.T, lines <-chan string, text string) string {
	t.Helper()
	timeout := time.After(streamPatience)
	var seen strings.Builder
	for {
		select {
		case line, open := <-lines:
			if !open {
				t.Fatalf("the stream ended before %q, after %s", text, &seen)
			}
			seen.WriteString(line + "\n")
			if strings.Contains(line, text) {
				return seen.String()
			}
		case <-timeout:
			t.Fatalf("the stream did not send %q, only %s", text, &seen)
		}
	}
}

// sendIncomplete announces more bytes of the body than it sends, and keeps the connection open.
func sendIncomplete(t *testing.T, server *httptest.Server, request *http.Request, body string) net.Conn {
	t.Helper()
	connection, err := (&net.Dialer{}).DialContext(t.Context(), "tcp", server.Listener.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = connection.Close() })
	var head strings.Builder
	fmt.Fprintf(&head, "%s %s HTTP/1.1\r\nHost: reecho\r\nContent-Length: %d\r\n", request.Method, request.URL.RequestURI(), len(body)+100)
	_ = request.Header.Write(&head)
	if _, err := io.WriteString(connection, head.String()+"\r\n"+body); err != nil {
		t.Fatal(err)
	}
	return connection
}

// answerWithin returns the status 0 when the connection gets no answer in time.
func answerWithin(t *testing.T, connection net.Conn, patience time.Duration) (status int) {
	t.Helper()
	if err := connection.SetReadDeadline(time.Now().Add(patience)); err != nil {
		t.Fatal(err)
	}
	response, err := http.ReadResponse(bufio.NewReader(connection), nil)
	if err != nil {
		return 0
	}
	_ = response.Body.Close()
	return response.StatusCode
}

func waitForEnd(t *testing.T, lines <-chan string) {
	t.Helper()
	timeout := time.After(streamPatience)
	for {
		select {
		case _, open := <-lines:
			if !open {
				return
			}
		case <-timeout:
			t.Fatal("the stream is still open")
		}
	}
}

func TestStreamKeepsToItsTeam(t *testing.T) {
	s := newTeamServer(t)
	server := listen(t, s)
	path := s.ids.Replace("/teams/{team}/stream")

	_, notFound := s.call(t, s.captain, "GET /teams/nosuchobject/stream", "")
	for name, cookie := range map[string]*http.Cookie{"outsider": s.outsider, "administrator": s.admin} {
		if status, answer := s.call(t, cookie, "GET "+path, ""); status != http.StatusNotFound || answer != notFound {
			t.Errorf("%s got %d %s, want 404 %s", name, status, answer, notFound)
		}
	}
	if status, _ := s.call(t, nil, "GET "+path, ""); status != http.StatusUnauthorized {
		t.Errorf("a stream without a session got %d", status)
	}

	member := openStream(t, server, s.member, path+"?since=0")
	removed := openStream(t, server, s.teammate, path+"?since=0")
	readUntil(t, removed, `"commented"`)
	s.must(t, s.captain, s.ids.Replace("DELETE /teams/{team}/members/{user}"), "", nil)
	waitForEnd(t, removed)

	s.must(t, s.captain, s.ids.Replace("DELETE /challenges/{challenge}"), "", nil)
	// Only the other team has events of the administrator.
	if seen := readUntil(t, member, `"challenge_deleted"`); strings.Contains(seen, `"admin"`) {
		t.Errorf("the stream shows events of the other team in %s", seen)
	}
}

func TestLogOutEndsStream(t *testing.T) {
	s := newTeamServer(t)
	server := listen(t, s)
	stream := openStream(t, server, s.member, s.ids.Replace("/teams/{team}/stream?since=0"))
	readUntil(t, stream, `"commented"`)
	s.must(t, s.member, "DELETE /session", "", nil)
	// The session is checked at the next event or heartbeat.
	s.must(t, s.captain, s.ids.Replace("DELETE /challenges/{challenge}"), "", nil)
	waitForEnd(t, stream)
}

func TestStreamDoesNotWaitForBody(t *testing.T) {
	s := newTeamServer(t)
	server := listen(t, s)
	request := httptest.NewRequest(http.MethodGet, s.ids.Replace("/api/v1/teams/{team}/stream"), nil)
	request.AddCookie(s.member)
	connection := sendIncomplete(t, server, request, "")
	if status := answerWithin(t, connection, streamPatience); status != http.StatusBadRequest {
		t.Errorf("a stream request that announces a body was answered %d, want 400", status)
	}
}

func TestStopEndsStreams(t *testing.T) {
	stopping, stop := context.WithCancel(t.Context())
	defer stop()
	s := teamServer{Handler: New(stopping, newService(t), false)}
	s.admin = logIn(t, s, adminLogin)
	s.must(t, s.admin, "PUT /me/password", `{"current_password":"`+adminPassword+`","new_password":"second horse"}`, nil)
	var team model.Team
	s.must(t, s.admin, "POST /teams", `{"handle":"team","name":"Team"}`, &team)
	server := listen(t, s)
	stream := openStream(t, server, s.admin, "/teams/"+team.ID+"/stream?since=0")
	readUntil(t, stream, "member_changed")

	stop()
	deadline, cancel := context.WithTimeout(t.Context(), streamPatience)
	defer cancel()
	if err := server.Config.Shutdown(deadline); err != nil {
		t.Errorf("stop with an open stream, %v", err)
	}
}

func TestStreamStartsWhereReaderIs(t *testing.T) {
	s := newTeamServer(t)
	server := listen(t, s)
	path := s.ids.Replace("/teams/{team}/stream")
	fromNow := openStream(t, server, s.member, path)
	// The last event has a lower seq, so this reader is ahead only by its header.
	reconnected := reconnectStream(t, server, s.member, path+"?since=0", "1000000")
	if seen := readUntil(t, reconnected, "data:"); !strings.Contains(seen, "event: reset") {
		t.Errorf("a reconnection with since sent %s, want a reset for its Last-Event-ID", seen)
	}
	// The comment shows that the first stream has read the log.
	readUntil(t, fromNow, ":")
	s.must(t, s.captain, s.ids.Replace("DELETE /challenges/{challenge}"), "", nil)
	if seen := readUntil(t, fromNow, `"challenge_deleted"`); strings.Contains(seen, `"commented"`) {
		t.Errorf("a stream without since sent earlier events: %s", seen)
	}
}

func TestStreamMarksOnlyNotificationsOfItsReader(t *testing.T) {
	s := newTeamServer(t)
	server := listen(t, s)
	stream := s.ids.Replace("/teams/{team}/stream")
	var teammate model.Account
	s.must(t, s.teammate, "GET /me", "", &teammate)
	client := s.addClient(t, s.teammate, s.ids.Replace("{team}"), `{"name":"laptop"}`)

	seenBy := map[string]<-chan string{
		"teammate": openStream(t, server, s.teammate, stream), "captain": openStream(t, server, s.captain, stream),
		"agent": openStreamWith(t, server, http.Header{"Authorization": {client}}, stream),
	}
	for _, lines := range seenBy {
		readUntil(t, lines, ":")
	}
	s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/findings"), `{"title":"Overflows"}`, nil)
	s.must(t, s.member, s.ids.Replace("POST /challenges/{challenge}/comments"), `{"text":"@`+teammate.Name+` look"}`, nil)
	var page model.NotificationPage
	s.must(t, s.teammate, "GET /me/notifications?limit=1", "", &page)
	mark := fmt.Sprintf(`"notification":%d}`, page.Notifications[0].Number)
	for name, lines := range seenBy {
		seen := readUntil(t, lines, `"type":"commented"`)
		if strings.Count(seen, `"notification"`) != strings.Count(seen, mark) || strings.Contains(seen, mark) != (name == "teammate") {
			t.Errorf("the stream of the %s has %s", name, seen)
		}
	}
}
