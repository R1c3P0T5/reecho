package service

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
)

func newCTFd(t *testing.T, challenges ...ctfdtest.Challenge) *ctfdtest.Server {
	t.Helper()
	server := ctfdtest.NewServer(challenges...)
	t.Cleanup(server.Close)
	return server
}

// block holds the responses of the server until release, and closes started at the first request.
func block(t *testing.T, server *ctfdtest.Server) (started <-chan struct{}, release func()) {
	t.Helper()
	first, released := make(chan struct{}), make(chan struct{})
	start := sync.OnceFunc(func() { close(first) })
	release = sync.OnceFunc(func() { close(released) })
	t.Cleanup(release)
	server.Override(func(http.ResponseWriter, *http.Request) bool {
		start()
		<-released
		return false
	})
	return first, release
}

func tokenInput(server *ctfdtest.Server) model.CTFdSourceInput {
	return model.CTFdSourceInput{URL: server.URL, CredentialKind: model.CTFdToken, Credential: ctfdtest.Token}
}

func addCompetition(t *testing.T, s *Service, actor Actor, teamID string) model.Competition {
	t.Helper()
	competition, err := s.CreateCompetition(t.Context(), actor, model.Competition{TeamID: teamID, Handle: "ctf", Name: "CTF"})
	if err != nil {
		t.Fatal(err)
	}
	return competition
}

func TestCTFdCredentialIsSealed(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	competition := addCompetition(t, s, captain, teamID)
	server := newCTFd(t)
	for _, connection := range []model.CTFdSourceInput{
		tokenInput(server),
		{URL: server.URL, CredentialKind: model.CTFdSession, Credential: ctfdtest.Session},
	} {
		source, err := s.SetCTFdSource(t.Context(), captain, competition.ID, connection)
		if err != nil {
			t.Fatal(err)
		}
		if source.Account != ctfdtest.AccountName || source.CredentialKind != connection.CredentialKind {
			t.Errorf("the source is %+v", source)
		}
	}

	events, err := json.Marshal(eventsAfter(t, s, captain, teamID, 0))
	if err != nil {
		t.Fatal(err)
	}
	stored := events
	for _, file := range []string{path, path + "-wal"} {
		content, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		stored = append(stored, content...)
	}
	for _, secret := range []string{ctfdtest.Token, ctfdtest.Session} {
		if bytes.Contains(stored, []byte(secret)) {
			t.Errorf("the database or the events hold %s in the clear", secret)
		}
	}
	if !bytes.Contains(events, []byte(`"kind":"ctfd"`)) || !bytes.Contains(events, []byte(`"change":"set"`)) || !bytes.Contains(events, []byte(`"change":"replaced"`)) {
		t.Errorf("the events %s do not tell that the connection was set and replaced", events)
	}
}

func TestInvalidSourceIsNotStored(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	competition := addCompetition(t, s, captain, teamID)
	server := newCTFd(t)
	before := len(eventsAfter(t, s, captain, teamID, 0))

	wrong := tokenInput(server)
	wrong.Credential = "ctfd_wrong"
	_, err := s.SetCTFdSource(t.Context(), captain, competition.ID, wrong)
	if failure, ok := errors.AsType[*CTFdError](err); !ok || failure.Reason != ctfd.CredentialRejected {
		t.Errorf("a wrong token got %v", err)
	}
	requests := server.Requests()
	for _, address := range []string{
		"https://reader:made-up@" + server.Listener.Addr().String(), "reader@" + server.Listener.Addr().String(), "ftp://" + server.Listener.Addr().String(), "//" + server.Listener.Addr().String(), "",
	} {
		connection := tokenInput(server)
		connection.URL = address
		if _, err := s.SetCTFdSource(t.Context(), captain, competition.ID, connection); !errors.Is(err, ErrInvalidCTFdURL) {
			t.Errorf("the address %q got %v", address, err)
		}
	}
	for _, secret := range []string{"", "two words", "line\r\nX-Injected: 1", "a;b"} {
		connection := tokenInput(server)
		connection.Credential = secret
		if _, err := s.SetCTFdSource(t.Context(), captain, competition.ID, connection); !errors.Is(err, ErrInvalidCTFdCredential) {
			t.Errorf("the secret %q got %v", secret, err)
		}
	}

	if server.Requests() != requests {
		t.Error("an invalid connection reached CTFd")
	}
	if _, err := s.CTFdSource(t.Context(), captain, competition.ID); !errors.Is(err, ErrCTFdSourceNotFound) {
		t.Errorf("a refused connection left %v", err)
	}
	if after := len(eventsAfter(t, s, captain, teamID, 0)); after != before {
		t.Errorf("refused connections wrote %d events", after-before)
	}
}

func TestStopCancelsCredentialCheck(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	competition := addCompetition(t, s, captain, addTeam(t, s, captain))
	server := newCTFd(t)
	started, _ := block(t, server)
	done := make(chan error, 1)
	go func() {
		_, err := s.SetCTFdSource(t.Context(), captain, competition.ID, tokenInput(server))
		done <- err
	}()
	<-started
	s.Stop()
	select {
	case err := <-done:
		if !errors.Is(err, ErrStopping) {
			t.Errorf("a credential check during the stop got %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Error("a credential check held its request after the stop")
	}
}

func TestOnlyCaptainSendsRequestToCTFd(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain, member, outsider := addUser(t, s, "captain"), addUser(t, s, "member"), addUser(t, s, "outsider")
	teamID := addTeam(t, s, captain)
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, teamID)); err != nil {
		t.Fatal(err)
	}
	competition := addCompetition(t, s, captain, teamID)
	server := newCTFd(t)

	for _, refused := range []struct {
		actor Actor
		want  error
	}{{member, ErrForbidden}, {outsider, ErrNotFound}} {
		_, err := s.SetCTFdSource(t.Context(), refused.actor, competition.ID, tokenInput(server))
		if !errors.Is(err, refused.want) {
			t.Errorf("%s got %v, want %v", refused.actor.user.Name, err, refused.want)
		}
	}
	if server.Requests() != 0 {
		t.Errorf("CTFd got %d requests for accounts that may not connect it", server.Requests())
	}
}

func TestDemotedCaptainStoresNoSource(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain, demoted := addUser(t, s, "captain"), addUser(t, s, "demoted")
	teamID := addTeam(t, s, captain)
	if _, err := s.JoinTeam(t.Context(), demoted, addInvite(t, s, captain, teamID)); err != nil {
		t.Fatal(err)
	}
	if _, err := s.SetMemberRole(t.Context(), captain, teamID, demoted.user.ID, model.RoleCaptain); err != nil {
		t.Fatal(err)
	}
	competition := addCompetition(t, s, captain, teamID)
	server := newCTFd(t)
	started, release := block(t, server)
	done := make(chan error, 1)
	go func() {
		_, err := s.SetCTFdSource(t.Context(), demoted, competition.ID, tokenInput(server))
		done <- err
	}()
	<-started
	if _, err := s.SetMemberRole(t.Context(), captain, teamID, demoted.user.ID, model.RoleMember); err != nil {
		t.Fatal(err)
	}
	release()
	if err := <-done; !errors.Is(err, ErrForbidden) {
		t.Errorf("a captain demoted while CTFd answered got %v", err)
	}
	if _, err := s.CTFdSource(t.Context(), captain, competition.ID); !errors.Is(err, ErrCTFdSourceNotFound) {
		t.Errorf("the connection after the refusal is %v", err)
	}
}

func TestLostServerKeyIsNotReplaced(t *testing.T) {
	t.Parallel()
	directory := t.TempDir()
	path, keyPath := filepath.Join(directory, "reecho.db"), filepath.Join(directory, "server.key")
	server := newCTFd(t)
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	competition := addCompetition(t, s, captain, addTeam(t, s, captain))
	if _, err := s.SetCTFdSource(t.Context(), captain, competition.ID, tokenInput(server)); err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(keyPath); err != nil {
		t.Fatal(err)
	}

	s = openService(t, path)
	if _, err := os.Stat(keyPath); err == nil {
		t.Fatal("a new key replaced the lost one while a credential is sealed with it")
	}
	if _, err := s.SetCTFdSource(t.Context(), captain, competition.ID, tokenInput(server)); !errors.Is(err, ErrServerKeyMissing) {
		t.Errorf("a connection without the key got %v", err)
	}
	expectOverview := func(connected, keyMissing bool) {
		t.Helper()
		overview, err := s.CTFdOverview(t.Context(), captain, competition.ID)
		if err != nil || (overview.Connection != nil) != connected || overview.ServerKeyMissing != keyMissing {
			t.Errorf("the overview is %+v, %v, want connected %t and key missing %t", overview, err, connected, keyMissing)
		}
	}
	expectOverview(true, true)
	if err := s.DeleteCTFdSource(t.Context(), captain, competition.ID); err != nil {
		t.Fatal(err)
	}
	expectOverview(false, true)

	s = openService(t, path)
	expectOverview(false, false)
	if _, err := s.SetCTFdSource(t.Context(), captain, competition.ID, tokenInput(server)); err != nil {
		t.Errorf("a connection after the last sealed credential is gone got %v", err)
	}
}

func TestNormalizeCTFdURL(t *testing.T) {
	t.Parallel()
	for address, want := range map[string]string{
		" HTTPS://CTF.Example:443/ ":                      "https://ctf.example",
		"http://ctf.example:80/play/":                     "http://ctf.example/play",
		"https://ctf.example:8443":                        "https://ctf.example:8443",
		"http://[2001:DB8::1]:80":                         "http://[2001:db8::1]",
		"http://[2001:db8::1]:8000/":                      "http://[2001:db8::1]:8000",
		" ctf.example/challenges ":                        "https://ctf.example",
		"ctf.example:8000":                                "https://ctf.example:8000",
		"ctf.example/login?next=https://ctf.example/team": "https://ctf.example",

		"https://ctf.example/challenges#name-12":    "https://ctf.example",
		"https://ctf.example/scoreboard/?page=2":    "https://ctf.example",
		"https://ctf.example/users/12":              "https://ctf.example",
		"https://ctf.example/teams/new":             "https://ctf.example",
		"https://ctf.example/admin/challenges/3":    "https://ctf.example",
		"https://example.org/ctfd/challenges":       "https://example.org/ctfd",
		"https://example.org/ctfd/":                 "https://example.org/ctfd",
		"https://example.org/team/ctfd":             "https://example.org/team/ctfd",
		"https://example.org/my-challenges":         "https://example.org/my-challenges",
		"https://example.org/play/challenges/login": "https://example.org/play/challenges",
	} {
		if got, err := normalizeCTFdURL(address); err != nil || got != want {
			t.Errorf("%q became %q, %v, want %q", address, got, err, want)
		}
	}
}

func TestUnexpectedResponseNamesCleanedAddress(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	competition := addCompetition(t, s, captain, addTeam(t, s, captain))
	server := httptest.NewServer(http.NotFoundHandler())
	t.Cleanup(server.Close)

	connection := model.CTFdSourceInput{CredentialKind: model.CTFdToken, Credential: "ctfd_made-up"}
	connection.URL = server.URL + "/nowhere/challenges?page=2"
	_, err := s.SetCTFdSource(t.Context(), captain, competition.ID, connection)
	if want := server.URL + "/nowhere does not respond as CTFd does"; err == nil || err.Error() != want {
		t.Errorf("an address without a CTFd got %v, want %q", err, want)
	}
}

func TestBoardTellsFailingSync(t *testing.T) {
	t.Parallel()
	team := newSyncedTeam(t)
	client := clientOf(t, team.Service, team.captain, team.competition.TeamID, "client")
	failing := func(actor Actor) bool {
		t.Helper()
		board, err := team.Board(t.Context(), actor, team.competition.ID)
		if err != nil {
			t.Fatal(err)
		}
		return board.Competition.CTFdSyncFailing
	}
	team.ctfd.Override(func(w http.ResponseWriter, _ *http.Request) bool {
		w.WriteHeader(http.StatusUnauthorized)
		return true
	})
	team.sync(t)
	if !failing(team.captain) || failing(client) {
		t.Errorf("after a refused credential: member %t, client %t", failing(team.captain), failing(client))
	}
	team.ctfd.Override(nil)
	team.sync(t)
	if failing(team.captain) {
		t.Error("the warning stays after a sync that succeeded")
	}
}
