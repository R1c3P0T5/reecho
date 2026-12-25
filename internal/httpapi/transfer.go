package httpapi

import (
	"context"
	"net/http"
	"sync"
	"time"
)

// Shorter than the time that a graceful stop waits, so that a cut transfer still ends in order.
const transferStopTimeout = 5 * time.Second

// transferDeadline is a read or write deadline of a connection that moves forward while bytes pass.
type transferDeadline struct {
	set  func(time.Time) error
	idle time.Duration

	mu     sync.Mutex
	end    time.Time
	lifted bool
}

// extend is called before each read or write. A response without a connection has no deadline.
func (d *transferDeadline) extend() {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.lifted {
		return
	}
	next := time.Now().Add(d.idle)
	if !d.end.IsZero() && next.After(d.end) {
		next = d.end
	}
	_ = d.set(next)
}

func (d *transferDeadline) endWithin(timeout time.Duration) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.lifted {
		return
	}
	end := time.Now().Add(timeout)
	if d.end.IsZero() || end.Before(d.end) {
		d.end = end
	}
	_ = d.set(d.end)
}

// lift ends the deadline after the transfer, for good.
func (d *transferDeadline) lift() {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.lifted = true
	_ = d.set(time.Time{})
}

// limitOnStop leaves a running transfer little time once the server stops. The caller calls release after the transfer.
func (d *transferDeadline) limitOnStop(stopping context.Context) (release func() bool) {
	return context.AfterFunc(stopping, func() { d.endWithin(transferStopTimeout) })
}

// pacedResponse lets a download take any time while the client keeps reading.
type pacedResponse struct {
	http.ResponseWriter
	deadline *transferDeadline
	broken   bool
}

func (p *pacedResponse) Write(content []byte) (int, error) {
	p.deadline.extend()
	n, err := p.ResponseWriter.Write(content)
	p.broken = p.broken || err != nil
	return n, err
}
