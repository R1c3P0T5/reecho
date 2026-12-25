package main

import (
	"context"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestStopDoesNotWaitForBody(t *testing.T) {
	entered := make(chan struct{}, 2)
	mux := http.NewServeMux()
	mux.HandleFunc("/read", func(_ http.ResponseWriter, r *http.Request) {
		entered <- struct{}{}
		_, _ = io.ReadAll(r.Body)
	})
	// net/http reads the body that a handler leaves.
	mux.HandleFunc("/ignore", func(http.ResponseWriter, *http.Request) { entered <- struct{}{} })
	var active activeConnections
	server := httptest.NewUnstartedServer(mux)
	server.Config.ConnState = active.track
	server.Start()
	defer server.Close()
	for _, path := range []string{"/read", "/ignore"} {
		connection, err := (&net.Dialer{}).DialContext(t.Context(), "tcp", server.Listener.Addr().String())
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = connection.Close() }()
		if _, err := io.WriteString(connection, "POST "+path+" HTTP/1.1\r\nHost: reecho\r\nContent-Length: 100\r\n\r\n{"); err != nil {
			t.Fatal(err)
		}
		<-entered
	}

	active.limitReads(100 * time.Millisecond)
	deadline, cancel := context.WithTimeout(t.Context(), 3*time.Second)
	defer cancel()
	if err := server.Config.Shutdown(deadline); err != nil {
		t.Errorf("stop while bodies lack their last bytes, %v", err)
	}
}
