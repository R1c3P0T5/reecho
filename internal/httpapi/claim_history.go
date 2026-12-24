package httpapi

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type claimHistoryInput struct {
	CompetitionID string    `path:"competition"`
	From          time.Time `query:"from" doc:"Return only the claims that ran after this time"`
}

type claimHistoryOutput struct {
	Body model.ClaimHistory
}

func (v v1) registerClaimHistory(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-competition-claims",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/claims",
		Summary:     "Get the claims on the challenges of a competition and when each actor last wrote",
		Errors:      teamErrors,
	}, v.claimHistory)
}

func (v v1) claimHistory(ctx context.Context, input *claimHistoryInput) (*claimHistoryOutput, error) {
	history, err := v.service.ClaimHistory(ctx, actorFrom(ctx), input.CompetitionID, input.From)
	if err != nil {
		return nil, err
	}
	return &claimHistoryOutput{Body: history}, nil
}
