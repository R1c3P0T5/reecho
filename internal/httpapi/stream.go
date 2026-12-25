package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// Shorter than the time that a graceful stop waits for a blocked write.
const streamWriteTimeout = 5 * time.Second

const unexpectedBodyTimeout = time.Second

type teamStreamInput struct {
	TeamID      string `path:"team"`
	Since       int64  `query:"since" minimum:"0" doc:"Send the events after this seq. When absent, only those from now on"`
	LastEventID int64  `header:"Last-Event-ID" minimum:"0" doc:"Replaces since when a browser reconnects"`
}

func (v v1) registerStream(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "stream-team-events",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/stream",
		Summary:     "Follow the events of a team as server-sent events",
		Description: "Each message holds one event. " +
			"Its field notification is the number of the notification that the reader got for it, and absent without one. " +
			"A message of type reset replaces the events when " +
			"the reader is too far behind, and asks it to load its data again. " +
			"Without since, the stream starts after the last event and sends nothing until the next one. " +
			"With a since past the last event, it starts with a reset that carries the seq of the last event. " +
			"An account can hold 32 streams open, and each of its API tokens as many. A further one is answered with 429.",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"text/event-stream": {}}},
		},
		Errors: append([]int{http.StatusBadRequest, http.StatusTooManyRequests}, teamErrors...),
	}, v.openTeamStream)
}

// refuseBody answers a GET request with a body. net/http waits for the whole body before it sends any response.
func refuseBody(w http.ResponseWriter) {
	_ = http.NewResponseController(w).SetReadDeadline(time.Now().Add(unexpectedBodyTimeout))
	writeError(w, newError(http.StatusBadRequest, "the request must have no body"))
}

func (v v1) openTeamStream(_ context.Context, input *teamStreamInput) (*huma.StreamResponse, error) {
	return &huma.StreamResponse{Body: func(ctx huma.Context) {
		r, w := humachi.Unwrap(ctx)
		if r.ContentLength != 0 {
			refuseBody(w)
			return
		}
		var since *int64
		switch {
		case r.Header.Get("Last-Event-ID") != "":
			since = &input.LastEventID
		case r.URL.Query().Has("since"):
			since = &input.Since
		}
		v.sendTeamEvents(w, r, input.TeamID, since)
	}}, nil
}

func (v v1) sendTeamEvents(w http.ResponseWriter, r *http.Request, teamID string, since *int64) {
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	defer context.AfterFunc(v.stopping, cancel)()

	stream := eventStream{response: w}
	for batch, err := range v.service.FollowTeam(ctx, actorFrom(ctx), teamID, since) {
		if err != nil {
			answer := errorResponse(r, err)
			if !stream.started {
				writeError(w, answer)
			}
			return
		}
		if err := stream.send(batch); err != nil {
			return
		}
	}
}

type eventStream struct {
	response http.ResponseWriter
	started  bool
}

func (s *eventStream) start() error {
	s.started = true
	header := s.response.Header()
	header.Set("Content-Type", "text/event-stream")
	header.Set("Cache-Control", "no-store, no-transform")
	// nginx holds back a response without this header.
	header.Set("X-Accel-Buffering", "no")
	// The read deadline of the server ends the request even after its body was read.
	return http.NewResponseController(s.response).SetReadDeadline(time.Time{})
}

func (s *eventStream) send(batch model.EventBatch) error {
	if !s.started {
		if err := s.start(); err != nil {
			return err
		}
	}
	messages, err := encodeBatch(batch)
	if err != nil {
		return err
	}
	controller := http.NewResponseController(s.response)
	if err := controller.SetWriteDeadline(time.Now().Add(streamWriteTimeout)); err != nil {
		return err
	}
	if _, err := s.response.Write(messages); err != nil {
		return err
	}
	if err := controller.Flush(); err != nil {
		return err
	}
	// An expired deadline would break off the end of the response.
	return controller.SetWriteDeadline(time.Time{})
}

type streamedEvent struct {
	model.Event
	Notification int64 `json:"notification,omitempty"`
}

func encodeBatch(batch model.EventBatch) ([]byte, error) {
	if batch.Reset {
		// Browsers drop a message without data.
		return fmt.Appendf(nil, "event: reset\nid: %d\ndata: {}\n\n", batch.Cursor), nil
	}
	if len(batch.Events) == 0 {
		return []byte(":\n\n"), nil
	}
	var messages bytes.Buffer
	for _, event := range batch.Events {
		data, err := json.Marshal(streamedEvent{event, batch.Notifications[event.Seq]})
		if err != nil {
			return nil, err
		}
		fmt.Fprintf(&messages, "id: %d\ndata: %s\n\n", event.Seq, data)
	}
	return messages.Bytes(), nil
}
