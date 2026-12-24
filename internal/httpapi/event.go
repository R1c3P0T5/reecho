package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type teamEventsInput struct {
	TeamID string `path:"team"`
	Since  int64  `query:"since" minimum:"0" doc:"Return the events after this seq"`
	Limit  int    `query:"limit" minimum:"1" maximum:"200" default:"50"`
}

type teamEventsOutput struct {
	Body model.EventPage
}

func (v v1) registerEvents(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-team-events",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/events",
		Summary:     "List the events of a team, oldest first",
		Errors:      teamErrors,
	}, v.teamEvents)
}

func (v v1) teamEvents(ctx context.Context, input *teamEventsInput) (*teamEventsOutput, error) {
	page, err := v.service.TeamEvents(ctx, actorFrom(ctx), input.TeamID, input.Since, input.Limit)
	if err != nil {
		return nil, err
	}
	return &teamEventsOutput{Body: page}, nil
}
