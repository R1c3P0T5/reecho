package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

// Each part of the stop used to have a time limit of its own.
func TestStopHasOneTimeLimit(t *testing.T) {
	const limit = time.Second
	entered := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		close(entered)
		time.Sleep(limit / 2)
	}))
	defer server.Close()
	go func() {
		if response, err := http.Get(server.URL); err == nil {
			_ = response.Body.Close()
		}
	}()
	<-entered

	hanging := make(chan struct{})
	defer close(hanging)
	start := time.Now()
	if err := stop(server.Config, func() { <-hanging }, limit); err != nil {
		t.Errorf("the stop got %v", err)
	}
	if took := time.Since(start); took >= limit*5/4 {
		t.Errorf("the stop took %s, want at most %s", took, limit)
	}
}
