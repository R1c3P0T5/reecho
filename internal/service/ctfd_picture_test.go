package service

import (
	"fmt"
	"image"
	"image/png"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// pictureHost answers /picture.png with a picture and every other path with 404.
type pictureHost struct {
	mu          sync.Mutex
	requests    map[string]int
	credentials map[string]string
}

func (h *pictureHost) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.requests[r.URL.Path]++
	h.credentials[r.URL.Path] = r.Header.Get("Authorization") + r.Header.Get("Cookie")
	if !strings.HasSuffix(r.URL.Path, "picture.png") {
		http.NotFound(w, r)
		return
	}
	_ = png.Encode(w, image.NewGray(image.Rect(0, 0, 30, 20)))
}

// A sync dropped the picture of a challenge and the server ended before it removed the file.
func TestStartRemovesDroppedPicture(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, ctfdtest.Challenge{ID: 1, Name: "Old", Description: "![](/files/picture.png)"})
	host := &pictureHost{requests: map[string]int{}, credentials: map[string]string{}}
	s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != "/files/picture.png" {
			return false
		}
		host.ServeHTTP(w, r)
		return true
	})
	s.sync(t)
	challenge := s.challenge(t, "Old")
	s.removals.Wait()
	// Without s.write, nothing removes the file of this deletion.
	err := s.store.Write(t.Context(), func(tx *store.Tx) error { return tx.DeletePictures(challenge.ID) })
	if err != nil {
		t.Fatal(err)
	}
	if err := s.CleanAttachmentDir(t.Context()); err != nil {
		t.Fatal(err)
	}
	s.removals.Wait()
	left, _, err := s.Service.files.Unused(func(blob.Hash) bool { return false })
	if err != nil || left != 0 {
		t.Errorf("the directory holds %d files, %v", left, err)
	}
}

func TestSyncFetchesPictures(t *testing.T) {
	t.Parallel()
	host := &pictureHost{requests: map[string]int{}, credentials: map[string]string{}}
	elsewhere := httptest.NewServer(host)
	t.Cleanup(elsewhere.Close)
	s := newSyncedTeam(t, ctfdtest.Challenge{
		ID: 1, Name: "Pictures",
		Description: "![here](/files/picture.png) <img src=\"" + elsewhere.URL + "/picture.png\"> ![gone](" + elsewhere.URL + "/gone)",
	})
	s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != "/files/picture.png" {
			return false
		}
		host.ServeHTTP(w, r)
		return true
	})

	s.sync(t)
	s.sync(t)

	challenge := s.challenge(t, "Pictures")
	if len(challenge.Pictures) != 2 {
		t.Fatalf("stored %d pictures, want 2", len(challenge.Pictures))
	}
	if _, err := s.SaveWriteup(t.Context(), s.captain, challenge.ID, 0, "Done."); err != nil {
		t.Fatal(err)
	}
	archive, err := s.WriteupArchive(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	archive.Close()
	held := 0
	for _, file := range archive.files {
		if file.picture != "" {
			held++
		}
	}
	// The two have one name and one content.
	if held != 1 {
		t.Errorf("the archive holds %d pictures of the description, want 1", held)
	}
	if host.credentials["/files/picture.png"] == "" {
		t.Error("CTFd got no credential for its own picture")
	}
	if got := host.credentials["/picture.png"]; got != "" {
		t.Errorf("another origin got the credential %q", got)
	}
	for path, got := range host.requests {
		if got != 1 {
			t.Errorf("two syncs asked %d times for %s, want 1", got, path)
		}
	}

	// Each of these syncs is after the next try is due.
	for day := range 10 {
		now := s.store.Now().Add(time.Duration(day+1) * 30 * 24 * time.Hour)
		if _, err := s.syncCTFd(t.Context(), s.competition.ID, now, requestedDownloads); err != nil {
			t.Fatal(err)
		}
	}
	if got := host.requests["/gone"]; got != maxPictureFailures {
		t.Errorf("a dead link was asked %d times, want %d", got, maxPictureFailures)
	}
}

// A description can name any path, and CTFd acts on a GET of some with the credential of the sync.
func TestPictureCredentialStaysWithFiles(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, ctfdtest.Challenge{
		ID: 1, Name: "Paths",
		Description: "![](/logout) ![](/files/../out) ![](/files/%2e%2e/logout) ![](/files/..%2flogout) ![](files/own.png)",
	})
	var mu sync.Mutex
	got := map[string]bool{}
	s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if strings.HasPrefix(r.URL.Path, "/api/") {
			return false
		}
		mu.Lock()
		defer mu.Unlock()
		got[r.URL.EscapedPath()] = r.Header.Get("Authorization")+r.Header.Get("Cookie") != ""
		http.NotFound(w, r)
		return true
	})

	s.sync(t)

	if len(got) != 5 {
		t.Fatalf("CTFd got requests for %v, want 5 paths", got)
	}
	for path, credential := range got {
		if credential != (path == "/files/own.png") {
			t.Errorf("%s got the credential: %t", path, credential)
		}
	}
}

// The quota is only known at the store for a picture of unknown length, which must not reset the count.
func TestPictureOverQuotaStopsBeingFetched(t *testing.T) {
	t.Parallel()
	var requests atomic.Int32
	host := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		requests.Add(1)
		w.(http.Flusher).Flush()
		_ = png.Encode(w, image.NewGray(image.Rect(0, 0, 30, 20)))
	}))
	t.Cleanup(host.Close)
	s := newSyncedTeam(t)
	s.maxTeamAttachmentBytes = 4
	s.ctfd.SetChallenges(ctfdtest.Challenge{ID: 1, Name: "Large", Description: "![](" + host.URL + "/a.png)"})

	for month := range 10 {
		now := s.store.Now().Add(time.Duration(month) * 30 * 24 * time.Hour)
		if _, err := s.syncCTFd(t.Context(), s.competition.ID, now, requestedDownloads); err != nil {
			t.Fatal(err)
		}
	}

	if got := requests.Load(); got != maxPictureFailures {
		t.Errorf("a picture over the quota was asked %d times, want %d", got, maxPictureFailures)
	}
}

// The picture of the CTFd that a challenge left would show as that of the new one.
func TestLinkToOtherCTFdDropsPictures(t *testing.T) {
	t.Parallel()
	serve := func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != "/files/map.png" {
			return false
		}
		_ = png.Encode(w, image.NewGray(image.Rect(0, 0, 30, 20)))
		return true
	}
	remote := ctfdtest.Challenge{ID: 1, Name: "Old", Description: "![](/files/map.png)"}
	s := newSyncedTeam(t, remote)
	s.ctfd.Override(serve)
	s.sync(t)
	old := s.challenge(t, "Old")
	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	remote.Name = "New"
	other := newCTFd(t, remote)
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(other)); err != nil {
		t.Fatal(err)
	}
	s.sync(t)

	linked, err := s.LinkChallengeToCTFd(t.Context(), s.captain, old.ID, "1")
	if err != nil {
		t.Fatal(err)
	}
	if len(linked.Pictures) != 0 {
		t.Errorf("the linked challenge kept %d pictures of the other CTFd", len(linked.Pictures))
	}
}

// One broken site must not hold back the pictures of the others or of CTFd.
func TestBrokenSiteStopsNoOtherPictures(t *testing.T) {
	broken := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
	}))
	t.Cleanup(broken.Close)
	good := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		time.Sleep(50 * time.Millisecond)
		_ = png.Encode(w, image.NewGray(image.Rect(0, 0, 30, 20)))
	}))
	t.Cleanup(good.Close)
	description := "![](" + broken.URL + "/a.png)"
	for i := range 2 * concurrentDownloads {
		description += fmt.Sprintf(" ![](%s/%d.png)", good.URL, i)
	}
	s := newSyncedTeam(t)
	var asked atomic.Bool
	s.ctfd.Override(func(_ http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path == "/files/own.png" {
			asked.Store(true)
		}
		return false
	})
	s.ctfd.SetChallenges(ctfdtest.Challenge{ID: 1, Name: "Broken", Description: description + " ![](/files/own.png)"})

	s.sync(t)

	if got := len(s.challenge(t, "Broken").Pictures); got != 2*concurrentDownloads {
		t.Errorf("stored %d pictures of another site, want %d", got, 2*concurrentDownloads)
	}
	if !asked.Load() {
		t.Error("CTFd was not asked for its picture")
	}
}

// A CTFd that asks for a pause after the files gets no requests for pictures.
func TestRateLimitedCTFdIsAskedForNoPictures(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t)
	var asked atomic.Bool
	s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
		switch r.URL.Path {
		case "/files/own.png":
			asked.Store(true)
		case handoutPath:
			w.WriteHeader(http.StatusTooManyRequests)
			return true
		}
		return false
	})
	s.ctfd.SetChallenges(ctfdtest.Challenge{
		ID: 1, Name: "Busy", Description: "![](/files/own.png)", Files: []string{handoutPath},
	})

	s.sync(t)

	if asked.Load() {
		t.Error("CTFd was asked for a picture after it answered 429")
	}
}
