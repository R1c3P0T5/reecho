package httpapi

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"
)

func TestRecoverPanics(t *testing.T) {
	t.Parallel()
	router := chi.NewRouter()
	router.Use(recoverPanics)
	router.Get("/early", func(http.ResponseWriter, *http.Request) { panic("early") })
	router.Get("/late", func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte("partial"))
		_ = http.NewResponseController(w).Flush()
		panic("late")
	})
	router.Get("/abort", func(http.ResponseWriter, *http.Request) { panic(http.ErrAbortHandler) })
	server := httptest.NewServer(router)
	defer server.Close()

	response, err := http.Get(server.URL + "/early")
	if err != nil {
		t.Fatal(err)
	}
	body, err := io.ReadAll(response.Body)
	_ = response.Body.Close()
	want := `{"error":{"code":"internal_server_error","message":"the server failed to handle the request"}}` + "\n"
	if err != nil || response.StatusCode != http.StatusInternalServerError || string(body) != want {
		t.Errorf("early panic answered %d %q, %v", response.StatusCode, body, err)
	}

	response, err = http.Get(server.URL + "/late")
	if err != nil {
		t.Fatal(err)
	}
	if body, err := io.ReadAll(response.Body); err == nil {
		t.Errorf("late panic ended the response normally with %q", body)
	}
	_ = response.Body.Close()

	if response, err := http.Get(server.URL + "/abort"); err == nil {
		_ = response.Body.Close()
		t.Errorf("aborted handler answered %d", response.StatusCode)
	}
}
