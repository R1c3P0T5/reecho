package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type ctftimeEventInput struct {
	Event string `query:"event" required:"true" doc:"The address of an event page on ctftime.org, or its number"`
}

type ctftimeEventOutput struct {
	Body model.CTFtimeEvent
}

func (v v1) registerCTFtime(api huma.API, limit huma.Middlewares) {
	huma.Register(api, huma.Operation{
		OperationID: "get-ctftime-event",
		Method:      http.MethodGet,
		Path:        "/ctftime-event",
		Summary:     "Read what a competition can take over from a CTFtime event",
		Description: "The server asks CTFtime once and stores nothing.",
		Middlewares: limit,
		Errors: []int{
			http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound, http.StatusUnprocessableEntity,
			http.StatusTooManyRequests, http.StatusServiceUnavailable,
		},
	}, v.ctftimeEvent)
}

func (v v1) ctftimeEvent(ctx context.Context, input *ctftimeEventInput) (*ctftimeEventOutput, error) {
	event, err := v.service.CTFtimeEvent(ctx, actorFrom(ctx), input.Event)
	if err != nil {
		return nil, err
	}
	return &ctftimeEventOutput{Body: event}, nil
}
