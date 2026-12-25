package main

import (
	"net"
	"net/http"
	"sync"
	"time"
)

// activeConnections holds the connections that serve a request.
type activeConnections struct {
	mu          sync.Mutex
	connections map[net.Conn]struct{}
}

func (a *activeConnections) track(connection net.Conn, state http.ConnState) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if state != http.StateActive {
		delete(a.connections, connection)
		return
	}
	if a.connections == nil {
		a.connections = map[net.Conn]struct{}{}
	}
	a.connections[connection] = struct{}{}
}

// limitReads ends the wait for a request body whose client stopped sending.
// The read timeout of the server would let it outlast the stop.
func (a *activeConnections) limitReads(timeout time.Duration) {
	a.mu.Lock()
	defer a.mu.Unlock()
	for connection := range a.connections {
		_ = connection.SetReadDeadline(time.Now().Add(timeout))
	}
}
