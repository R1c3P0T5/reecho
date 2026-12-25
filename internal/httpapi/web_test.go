package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/go-chi/chi/v5"
)

func TestWeb(t *testing.T) {
	t.Parallel()
	router := chi.NewRouter()
	mountWeb(router, fstest.MapFS{
		"index.html":       {Data: []byte("page")},
		"assets/app-1a.js": {Data: []byte("script")},
	})

	const immutable = "public, max-age=31536000, immutable"
	for _, test := range []struct {
		method, path string
		status       int
		body, cache  string
	}{
		{"GET", "/", http.StatusOK, "page", "no-cache"},
		{"GET", "/teams/1", http.StatusOK, "page", "no-cache"},
		{"GET", "/assets/app-1a.js", http.StatusOK, "script", immutable},
		{"GET", "/assets/app-0f.js", http.StatusNotFound, "404 page not found\n", ""},
		{"POST", "/teams/1", http.StatusNotFound, "404 page not found\n", ""},
	} {
		t.Run(test.method+" "+test.path, func(t *testing.T) {
			response := httptest.NewRecorder()
			router.ServeHTTP(response, httptest.NewRequest(test.method, test.path, nil))
			if response.Code != test.status || response.Body.String() != test.body {
				t.Errorf("got %d %q, want %d %q", response.Code, response.Body, test.status, test.body)
			}
			if cache := response.Header().Get("Cache-Control"); cache != test.cache {
				t.Errorf("got Cache-Control %q, want %q", cache, test.cache)
			}
		})
	}
}

func TestUnknownAPIPathsAnswerJSON(t *testing.T) {
	t.Parallel()
	server := newServer(t)
	for _, path := range []string{"/api", "/api/unknown", "/api/v1", "/api/v1/unknown"} {
		response := send(t, server, request{method: http.MethodGet, path: path})
		if response.Code != http.StatusNotFound || !strings.HasPrefix(response.Body.String(), `{"error":{"code":"not_found"`) {
			t.Errorf("%s answered %d %s", path, response.Code, response.Body)
		}
	}
}

func TestSecurityHeaders(t *testing.T) {
	t.Parallel()
	server := newServer(t)
	for _, path := range []string{"/", "/api/v1/unknown"} {
		header := send(t, server, request{method: http.MethodGet, path: path}).Header()
		if header.Get("Content-Security-Policy") != contentSecurityPolicy || header.Get("X-Content-Type-Options") != "nosniff" {
			t.Errorf("%s answered with headers %v", path, header)
		}
	}
}
