// Package ctftime reads events from CTFtime.
package ctftime

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"sync"
	"time"

	"golang.org/x/sync/singleflight"

	"github.com/R1c3P0T5/reecho/internal/outbound"
)

const (
	// RequestTimeout and MaxResponseBytes bound the client of Events.
	RequestTimeout   = 10 * time.Second
	MaxResponseBytes = 4 << 20
)

const (
	// The list of CTFtime goes by start, so the past weeks hold the events that are running.
	listedBehind = 14 * 24 * time.Hour
	listedAhead  = 8 * 7 * 24 * time.Hour
	maxListed    = 200
	listedFor    = 10 * time.Minute
)

const eventsURL = "https://ctftime.org/api/v1/events/"

var (
	ErrNotFound    = errors.New("CTFtime has no event with this number")
	ErrUnreadable  = errors.New("the answer of CTFtime cannot be read")
	ErrUnreachable = errors.New("CTFtime cannot be reached, try again later")
)

// Event holds what CTFtime wrote, unchecked but for Logo. A field that is absent or of another type is zero.
type Event struct {
	Number      int64
	Title       string
	Start       string
	Finish      string
	Format      string
	Website     string
	Description string
	Weight      *float64
	Onsite      bool
	Location    string
	Organizers  []string
	Teams       *int64
	// Logo is empty unless it is an address that Events.Logo reads.
	Logo string
}

// Events reads through a client of package outbound.
type Events struct {
	HTTP *http.Client
	// CheckLogo refuses a picture that is not to be kept.
	CheckLogo func(picture []byte) error

	// The list is shared, so that CTFtime is not asked for each reader.
	reads    singleflight.Group
	mutex    sync.Mutex
	upcoming []Event
	readAt   time.Time

	logos logos
}

// Event reads one event now.
func (e *Events) Event(ctx context.Context, number int64) (Event, error) {
	body, err := e.get(ctx, eventsURL+strconv.FormatInt(number, 10)+"/")
	if err != nil {
		return Event{}, err
	}
	event, ok := readEvent(body)
	if !ok || event.Number != number {
		return Event{}, ErrUnreadable
	}
	e.logos.remember(event)
	return event, nil
}

// Upcoming returns the events that started in the last two weeks or start in the next eight,
// as they were at most ten minutes ago. Calls at the same time share one request.
func (e *Events) Upcoming(ctx context.Context) ([]Event, error) {
	if events, fresh := e.kept(); fresh {
		return events, nil
	}
	// The request goes on when its first caller leaves, because others can wait for it.
	lasting := context.WithoutCancel(ctx)
	read := e.reads.DoChan("", func() (any, error) { return e.readUpcoming(lasting) })
	select {
	case <-ctx.Done():
		return nil, context.Cause(ctx)
	case result := <-read:
		events, _ := result.Val.([]Event)
		return events, result.Err
	}
}

func (e *Events) kept() (events []Event, fresh bool) {
	e.mutex.Lock()
	defer e.mutex.Unlock()
	return e.upcoming, time.Since(e.readAt) < listedFor
}

func (e *Events) readUpcoming(ctx context.Context) ([]Event, error) {
	if events, fresh := e.kept(); fresh {
		return events, nil
	}
	now := time.Now()
	body, err := e.get(ctx, fmt.Sprintf("%s?limit=%d&start=%d&finish=%d",
		eventsURL, maxListed, now.Add(-listedBehind).Unix(), now.Add(listedAhead).Unix()))
	if errors.Is(err, ErrNotFound) {
		err = ErrUnreadable
	}
	if err != nil {
		return nil, err
	}
	var listed []json.RawMessage
	if json.Unmarshal(body, &listed) != nil {
		return nil, ErrUnreadable
	}
	events := []Event{}
	for _, one := range listed[:min(len(listed), maxListed)] {
		if event, ok := readEvent(one); ok {
			events = append(events, event)
			e.logos.remember(event)
		}
	}
	e.mutex.Lock()
	defer e.mutex.Unlock()
	e.upcoming, e.readAt = events, now
	return events, nil
}

func (e *Events) get(ctx context.Context, address string) ([]byte, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return nil, err
	}
	client := *e.HTTP
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	response, err := client.Do(request)
	if err != nil {
		return nil, requestFailure(ctx)
	}
	defer func() { _ = response.Body.Close() }()

	switch status := response.StatusCode; {
	case status == http.StatusNotFound:
		return nil, ErrNotFound
	// CTFtime refuses some clients with 403.
	case status == http.StatusForbidden || status == http.StatusTooManyRequests || status >= http.StatusInternalServerError:
		return nil, fmt.Errorf("HTTP %d, %w", status, ErrUnreachable)
	case status != http.StatusOK:
		return nil, fmt.Errorf("HTTP %d, %w", status, ErrUnreadable)
	}
	body, err := io.ReadAll(response.Body)
	if errors.Is(err, outbound.ErrTooLarge) {
		return nil, fmt.Errorf("%w, %w", outbound.ErrTooLarge, ErrUnreadable)
	}
	if err != nil {
		return nil, requestFailure(ctx)
	}
	return body, nil
}

// requestFailure drops the error of net/http, which can quote what the server sent.
func requestFailure(ctx context.Context) error {
	if ctx.Err() != nil {
		return context.Cause(ctx)
	}
	return ErrUnreachable
}

// readEvent refuses what is not an object with the number of an event.
func readEvent(body []byte) (Event, bool) {
	var fields map[string]json.RawMessage
	if err := json.Unmarshal(body, &fields); err != nil || field[int64](fields, "id") <= 0 {
		return Event{}, false
	}
	event := Event{
		Number:      field[int64](fields, "id"),
		Title:       field[string](fields, "title"),
		Start:       field[string](fields, "start"),
		Finish:      field[string](fields, "finish"),
		Format:      field[string](fields, "format"),
		Website:     field[string](fields, "url"),
		Description: field[string](fields, "description"),
		Weight:      field[*float64](fields, "weight"),
		Onsite:      field[bool](fields, "onsite"),
		Location:    field[string](fields, "location"),
		Teams:       field[*int64](fields, "participants"),
		Logo:        logoAddress(field[string](fields, "logo")),
	}
	for _, organizer := range field[[]struct{ Name string }](fields, "organizers") {
		event.Organizers = append(event.Organizers, organizer.Name)
	}
	return event, true
}

func field[T any](fields map[string]json.RawMessage, name string) T {
	var value, zero T
	if json.Unmarshal(fields[name], &value) != nil {
		return zero
	}
	return value
}
