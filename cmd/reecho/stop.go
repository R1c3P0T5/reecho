package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/R1c3P0T5/reecho/internal/log"
)

// stop ends the requests and then calls finish, both within the limit.
// The end of the process cuts off what is left, which every transaction survives.
func stop(server *http.Server, finish func(), limit time.Duration) error {
	deadline, cancel := context.WithTimeout(context.Background(), limit)
	defer cancel()
	if err := server.Shutdown(deadline); err != nil {
		return errors.Join(fmt.Errorf("stop within %s, %w", limit, err), server.Close())
	}
	finished := make(chan struct{})
	go func() {
		defer close(finished)
		finish()
	}()
	select {
	case <-finished:
	case <-deadline.Done():
		log.Warn("serve", "background tasks still run after %s", limit)
	}
	return nil
}
