package ctftime

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
)

type roundTrip func(*http.Request) (*http.Response, error)

func (f roundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestLogoAddressKeepsToCTFtime(t *testing.T) {
	t.Parallel()
	const kept = "https://ctftime.org//media/events/x.png"
	if got := logoAddress(kept); got != kept {
		t.Errorf("logoAddress(%q) = %q", kept, got)
	}
	for _, address := range []string{
		"", "/media/events/x.png", "http://ctftime.org/media/events/x.png", "https://example.org/media/events/x.png",
		"https://ctftime.org.example.org/media/x.png", "https://ctftime.org:8443/media/x.png",
		"https://user@ctftime.org/media/x.png", "https://ctftime.org/api/v1/events/",
		"https://ctftime.org/media/../api/x.png", "https://ctftime.org/media/%2e%2e/x.png",
		"https://ctftime.org/media/x.png?next=1", "https:ctftime.org/media/x.png",
	} {
		if got := logoAddress(address); got != "" {
			t.Errorf("logoAddress(%q) = %q, want none", address, got)
		}
	}
}

func TestLogoAsksCTFtimeOnce(t *testing.T) {
	t.Parallel()
	for name, refused := range map[string]error{"picture": nil, "refused picture": errors.New("not a picture")} {
		fetches := 0
		events := &Events{
			HTTP: &http.Client{Transport: roundTrip(func(r *http.Request) (*http.Response, error) {
				answer := "a picture"
				if r.URL.Path == "/api/v1/events/7/" {
					answer = `{"id":7,"logo":"https://ctftime.org/media/events/x.png"}`
				} else {
					fetches++
				}
				return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(answer))}, nil
			})},
			CheckLogo: func([]byte) error { return refused },
		}
		if _, err := events.Logo(context.Background(), 7); !errors.Is(err, ErrNoLogo) || fetches != 0 {
			t.Fatalf("%s: an event that was not read got %v after %d fetches", name, err, fetches)
		}
		if _, err := events.Event(context.Background(), 7); err != nil {
			t.Fatal(err)
		}
		for range 3 {
			picture, err := events.Logo(context.Background(), 7)
			if refused == nil && string(picture) != "a picture" || refused != nil && !errors.Is(err, ErrNoLogo) {
				t.Errorf("%s: got %q, %v", name, picture, err)
			}
		}
		if fetches != 1 {
			t.Errorf("%s: %d fetches, want 1", name, fetches)
		}
	}
}
