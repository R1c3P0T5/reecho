package ctfd

import (
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/outbound"
)

const handoutPath = "/files/0a1b2c/handout.zip"

// newFileClient reaches only 127.0.0.1, so that 127.0.0.2 stands for a refused address.
func newFileClient() *Client {
	client := newClient()
	client.Files = outbound.NewClient(outbound.Options{
		AllowedNetworks: []netip.Prefix{netip.MustParsePrefix("127.0.0.1/32")}, Timeout: timeLimit,
		MaxResponseBytes: maxResponseBytes,
	})
	client.FileIdleTimeout = timeLimit
	return client
}

func listedFile(t *testing.T, client *Client, source Source) File {
	t.Helper()
	snapshot, err := client.Snapshot(t.Context(), source)
	if err != nil {
		t.Fatal(err)
	}
	return snapshot.Challenges[0].Detail.Files[0]
}

func download(t *testing.T, client *Client, source Source, file File, etag string) (content, newETag string, err error) {
	t.Helper()
	arriving, err := client.Download(t.Context(), source, file, etag)
	if err != nil {
		return "", "", err
	}
	defer func() { _ = arriving.Close() }()
	read, err := io.ReadAll(arriving)
	return string(read), arriving.ETag, err
}

func TestDownloadKeepsCredentialFromStorage(t *testing.T) {
	var received http.Header
	storage := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		received = r.Header
		_, _ = io.WriteString(w, "from the storage")
	}))
	defer storage.Close()
	server := ctfdtest.NewServer(ctfdtest.Challenge{ID: 1, Name: "Stored elsewhere", Files: []string{handoutPath}})
	defer server.Close()

	for _, source := range []Source{tokenSource(server), {URL: server.URL, Kind: Session, Secret: ctfdtest.Session}} {
		var atCTFd http.Header
		server.ServeFile(handoutPath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			atCTFd = r.Header
			http.Redirect(w, r, storage.URL+"/bucket/handout.zip?signature=made-up", http.StatusFound)
		}))
		client := newFileClient()
		content, _, err := download(t, client, source, listedFile(t, client, source), "")
		if content != "from the storage" || err != nil {
			t.Fatalf("%s: the download got %q, %v", source.Kind, content, err)
		}
		if atCTFd.Get("Authorization")+atCTFd.Get("Cookie") == "" {
			t.Errorf("%s: CTFd did not get the credential", source.Kind)
		}
		for _, header := range []string{"Authorization", "Cookie", "Referer"} {
			if value := received.Get(header); value != "" {
				t.Errorf("%s: the storage got %s %q", source.Kind, header, value)
			}
		}
	}
}

func TestDownloadFromOtherOriginHasNoCredential(t *testing.T) {
	var received http.Header
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		received = r.Header
		_, _ = io.WriteString(w, "from elsewhere")
	}))
	defer other.Close()
	server := ctfdtest.NewServer(ctfdtest.Challenge{ID: 1, Name: "Elsewhere", Files: []string{other.URL + "/handout.zip"}})
	defer server.Close()
	client := newFileClient()
	for _, source := range []Source{tokenSource(server), {URL: server.URL, Kind: Session, Secret: ctfdtest.Session}} {
		if content, _, err := download(t, client, source, listedFile(t, client, source), ""); content != "from elsewhere" || err != nil {
			t.Fatalf("%s: the download got %q, %v", source.Kind, content, err)
		}
		for _, header := range []string{"Authorization", "Cookie"} {
			if value := received.Get(header); value != "" {
				t.Errorf("%s: another origin got %s %q", source.Kind, header, value)
			}
		}
	}
}

func TestPageIsNoFile(t *testing.T) {
	for _, c := range []struct {
		path, disposition string
		isFile            bool
	}{
		{handoutPath, "", false}, {handoutPath, "attachment; filename=handout.zip", true}, {"/files/0a1b2c/index.HTML", "", true},
	} {
		server := ctfdtest.NewServer(ctfdtest.Challenge{ID: 1, Name: "Behind a login", Files: []string{c.path}})
		server.ServeFile(c.path, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Content-Disposition", c.disposition)
			_, _ = io.WriteString(w, "<html>")
		}))
		client, source := newFileClient(), tokenSource(server)
		if _, _, err := download(t, client, source, listedFile(t, client, source), ""); c.isFile != (err == nil) {
			t.Errorf("%s with the disposition %q got %v", c.path, c.disposition, err)
		}
		server.Close()
	}
}

func TestDownloadAsksForNewContentOnly(t *testing.T) {
	server := ctfdtest.NewServer(ctfdtest.Challenge{ID: 1, Name: "Overwritten", Files: []string{handoutPath}})
	defer server.Close()
	client, source := newFileClient(), tokenSource(server)
	file := listedFile(t, client, source)
	_, etag, err := download(t, client, source, file, "")
	if err != nil || etag == "" {
		t.Fatalf("the first download got the tag %q, %v", etag, err)
	}
	if _, _, err := download(t, client, source, file, etag); !errors.Is(err, ErrNotModified) {
		t.Errorf("the same content got %v", err)
	}
	server.SetFile(handoutPath, "overwritten")
	if content, _, err := download(t, client, source, file, etag); content != "overwritten" || err != nil {
		t.Errorf("content that was overwritten got %q, %v", content, err)
	}
}

func TestDownloadFailureNamesItsReason(t *testing.T) {
	server := ctfdtest.NewServer(ctfdtest.Challenge{ID: 1, Name: "Hostile", Files: []string{handoutPath}})
	defer server.Close()
	client, source := newFileClient(), tokenSource(server)
	file := listedFile(t, client, source)
	endless := func(w http.ResponseWriter, r *http.Request) {
		for r.Context().Err() == nil {
			if _, err := io.WriteString(w, strings.Repeat("x", 1024)); err != nil {
				return
			}
		}
	}
	for name, c := range map[string]struct {
		serve http.HandlerFunc
		want  Reason
		idle  time.Duration
	}{
		"page of CTFd": {func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, "/setup", http.StatusFound)
		}, Redirected, timeLimit},
		"private storage": {func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, "http://127.0.0.2:9000/handout.zip", http.StatusFound)
		}, AddressNotAllowed, timeLimit},
		"announced length over the limit": {func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Length", "1000000000")
			_, _ = io.WriteString(w, "x")
		}, TooLarge, timeLimit},
		"endless": {endless, TooLarge, timeLimit},
		"cut off": {func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Length", "100")
			_, _ = io.WriteString(w, "x")
		}, Unreachable, timeLimit},
		"no answer": {func(_ http.ResponseWriter, r *http.Request) { <-r.Context().Done() }, Unreachable, 200 * time.Millisecond},
		"silent": {func(w http.ResponseWriter, r *http.Request) {
			_, _ = io.WriteString(w, "x")
			_ = http.NewResponseController(w).Flush()
			<-r.Context().Done()
		}, Unreachable, 200 * time.Millisecond},
		"not modified, without a question": {func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusNotModified)
		}, Redirected, timeLimit},
		"refused": {func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusForbidden) }, Forbidden, timeLimit},
	} {
		server.ServeFile(handoutPath, c.serve)
		client.FileIdleTimeout = c.idle
		start := time.Now()
		_, _, err := download(t, client, source, file, "")
		failure, isFailure := errors.AsType[*Error](err)
		if !isFailure || failure.Reason != c.want {
			t.Errorf("%s: the download got %v, want %s", name, err, c.want)
			continue
		}
		if text := failure.Error(); strings.Contains(text, "token") || strings.Contains(text, "handout") {
			t.Errorf("%s: the error quotes the address, %s", name, text)
		}
		if took := time.Since(start); took >= timeLimit {
			t.Errorf("%s: the download ended after %s", name, took)
		}
	}
}
