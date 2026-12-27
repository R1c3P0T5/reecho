package ctftime

import (
	"context"
	"errors"
	"net/url"
	"strings"
	"sync"
	"time"

	"golang.org/x/sync/singleflight"

	"github.com/R1c3P0T5/reecho/internal/log"
)

const (
	logoKeptFor     = 6 * time.Hour
	failureKeptFor  = 5 * time.Minute
	maxLogoFetches  = 6
	maxKeptPictures = 256
	maxKeptBytes    = 32 << 20
	maxKnownEvents  = 1000
)

// ErrNoLogo also stands for an event that has not been read, and for a logo that CTFtime did not give.
var ErrNoLogo = errors.New("the CTFtime event has no logo that can be used")

// logos keeps the addresses that CTFtime has named, and the pictures behind them.
type logos struct {
	mutex     sync.Mutex
	addresses map[int64]string
	pictures  map[string]*keptLogo
	bytes     int
	fetches   singleflight.Group
	slots     chan struct{}
}

type keptLogo struct {
	// picture is nil after a failure.
	picture       []byte
	until, usedAt time.Time
}

// logoAddress is empty for an address outside the media of ctftime.org.
func logoAddress(written string) string {
	address, err := url.Parse(written)
	if err != nil || address.Scheme != "https" || address.Host != "ctftime.org" || address.User != nil ||
		address.RawQuery != "" || address.Fragment != "" || strings.Contains(address.Path, "..") ||
		// CTFtime writes two slashes before the path.
		!strings.HasPrefix(strings.TrimLeft(address.Path, "/"), "media/") {
		return ""
	}
	return address.String()
}

// Read reports whether the event has been read, so that Logo knows its address.
func (e *Events) Read(number int64) bool {
	_, ok := e.logos.address(number)
	return ok
}

// Logo returns the picture of an event that has been read, from memory where it can.
// Calls at the same time share one request.
func (e *Events) Logo(ctx context.Context, number int64) ([]byte, error) {
	address, _ := e.logos.address(number)
	if address == "" {
		return nil, ErrNoLogo
	}
	picture, kept := e.logos.kept(address)
	if !kept {
		lasting := context.WithoutCancel(ctx)
		fetch := e.logos.fetches.DoChan(address, func() (any, error) {
			return e.fetchLogo(lasting, number, address), nil
		})
		select {
		case <-ctx.Done():
			return nil, context.Cause(ctx)
		case result := <-fetch:
			picture, _ = result.Val.([]byte)
		}
	}
	if picture == nil {
		return nil, ErrNoLogo
	}
	return picture, nil
}

// fetchLogo returns nil where there is no picture to keep.
func (e *Events) fetchLogo(ctx context.Context, number int64, address string) []byte {
	if picture, kept := e.logos.kept(address); kept {
		return picture
	}
	slots := e.logos.fetchSlots()
	slots <- struct{}{}
	defer func() { <-slots }()
	picture, err := e.get(ctx, address)
	// ErrNotFound speaks of an event.
	if errors.Is(err, ErrNotFound) {
		err = errors.New("HTTP 404")
	}
	if err == nil {
		err = e.CheckLogo(picture)
	}
	if err != nil {
		log.Warn("ctftime", "read of the logo of event %d failed, %v", number, err)
		picture = nil
	}
	e.logos.keep(address, picture)
	return picture
}

func (l *logos) remember(event Event) {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	if l.addresses == nil {
		l.addresses = map[int64]string{}
	}
	if _, known := l.addresses[event.Number]; !known && len(l.addresses) >= maxKnownEvents {
		for number := range l.addresses {
			delete(l.addresses, number)
			break
		}
	}
	l.addresses[event.Number] = event.Logo
}

func (l *logos) address(number int64) (string, bool) {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	address, ok := l.addresses[number]
	return address, ok
}

func (l *logos) fetchSlots() chan struct{} {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	if l.slots == nil {
		l.slots = make(chan struct{}, maxLogoFetches)
	}
	return l.slots
}

func (l *logos) kept(address string) (picture []byte, ok bool) {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	one := l.pictures[address]
	if one == nil || !time.Now().Before(one.until) {
		return nil, false
	}
	one.usedAt = time.Now()
	return one.picture, true
}

func (l *logos) keep(address string, picture []byte) {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	if l.pictures == nil {
		l.pictures = map[string]*keptLogo{}
	}
	l.drop(address)
	for len(l.pictures) >= maxKeptPictures || l.bytes+len(picture) > maxKeptBytes && len(l.pictures) > 0 {
		l.drop(l.leastUsed())
	}
	now := time.Now()
	kept := logoKeptFor
	if picture == nil {
		kept = failureKeptFor
	}
	l.pictures[address] = &keptLogo{picture: picture, until: now.Add(kept), usedAt: now}
	l.bytes += len(picture)
}

func (l *logos) drop(address string) {
	if one := l.pictures[address]; one != nil {
		l.bytes -= len(one.picture)
		delete(l.pictures, address)
	}
}

func (l *logos) leastUsed() (address string) {
	var oldest time.Time
	for one, kept := range l.pictures {
		if address == "" || kept.usedAt.Before(oldest) {
			address, oldest = one, kept.usedAt
		}
	}
	return address
}
