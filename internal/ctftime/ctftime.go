// Package ctftime reads an event from CTFtime.
package ctftime

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"time"

	"github.com/R1c3P0T5/reecho/internal/outbound"
)

const (
	// RequestTimeout and MaxResponseBytes bound the client of Events.
	RequestTimeout   = 10 * time.Second
	MaxResponseBytes = 1 << 20
)

const eventsURL = "https://ctftime.org/api/v1/events/"

var (
	ErrNotFound    = errors.New("CTFtime has no event with this number")
	ErrUnreadable  = errors.New("the answer of CTFtime cannot be read")
	ErrUnreachable = errors.New("CTFtime cannot be reached, try again later")
)

// Event holds what CTFtime wrote, unchecked. A field that is absent or of another type is zero.
type Event struct {
	Title       string
	Start       string
	Finish      string
	Format      string
	Website     string
	Description string
	Weight      *float64
}

// Events reads through a client of package outbound.
type Events struct {
	HTTP *http.Client
}

func (e Events) Event(ctx context.Context, number int64) (Event, error) {
	address := eventsURL + strconv.FormatInt(number, 10) + "/"
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return Event{}, err
	}
	client := *e.HTTP
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	response, err := client.Do(request)
	if err != nil {
		return Event{}, requestFailure(ctx)
	}
	defer func() { _ = response.Body.Close() }()

	switch status := response.StatusCode; {
	case status == http.StatusNotFound:
		return Event{}, ErrNotFound
	// CTFtime refuses some clients with 403.
	case status == http.StatusForbidden || status == http.StatusTooManyRequests || status >= http.StatusInternalServerError:
		return Event{}, fmt.Errorf("HTTP %d, %w", status, ErrUnreachable)
	case status != http.StatusOK:
		return Event{}, fmt.Errorf("HTTP %d, %w", status, ErrUnreadable)
	}
	body, err := io.ReadAll(response.Body)
	if errors.Is(err, outbound.ErrTooLarge) {
		return Event{}, fmt.Errorf("%w, %w", outbound.ErrTooLarge, ErrUnreadable)
	}
	if err != nil {
		return Event{}, requestFailure(ctx)
	}
	return readEvent(body, number)
}

// requestFailure drops the error of net/http, which can quote what the server sent.
func requestFailure(ctx context.Context) error {
	if ctx.Err() != nil {
		return context.Cause(ctx)
	}
	return ErrUnreachable
}

func readEvent(body []byte, number int64) (Event, error) {
	var fields map[string]json.RawMessage
	if err := json.Unmarshal(body, &fields); err != nil || field[int64](fields, "id") != number {
		return Event{}, ErrUnreadable
	}
	event := Event{
		Title:       field[string](fields, "title"),
		Start:       field[string](fields, "start"),
		Finish:      field[string](fields, "finish"),
		Format:      field[string](fields, "format"),
		Website:     field[string](fields, "url"),
		Description: field[string](fields, "description"),
		Weight:      field[*float64](fields, "weight"),
	}
	return event, nil
}

func field[T any](fields map[string]json.RawMessage, name string) T {
	var value, zero T
	if json.Unmarshal(fields[name], &value) != nil {
		return zero
	}
	return value
}
