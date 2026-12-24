package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type changesInput struct {
	CompetitionID string `path:"competition"`
	Since         int64  `query:"since" minimum:"0" doc:"Group the events after this seq"`
}

type changesOutput struct {
	Body model.Changes
}

func (v v1) registerChanges(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-changes",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/changes",
		Summary:     "Get what changed on each challenge of a competition after an event",
		Errors:      teamErrors,
	}, v.changes)
}

func (v v1) changes(ctx context.Context, input *changesInput) (*changesOutput, error) {
	changes, err := v.service.Changes(ctx, actorFrom(ctx), input.CompetitionID, input.Since)
	if err != nil {
		return nil, err
	}
	return &changesOutput{Body: changes}, nil
}
