package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type claimWorkInput struct {
	ChallengeID string `path:"challenge"`
	Body        *struct {
		Note    *string `json:"note,omitempty" doc:"One line on what the work is, kept from the renewed claim when absent. Kept with the claim, so it must not hold a flag"`
		Minutes *int64  `json:"minutes,omitempty" doc:"The time until the claim expires: when absent, that of the renewed claim, or 30"`
	}
}

type claimInput struct {
	ClaimID string `path:"claim"`
}

type releaseClaimInput struct {
	ClaimID string `path:"claim"`
	Body    *struct {
		Result string `json:"result,omitempty" doc:"One line on how the work went, kept only from the user of the claim"`
	}
}

type claimedWorkOutput struct {
	Status int
	Body   model.ClaimedWork
}

type claimOutput struct {
	Body model.Claim
}

func (v v1) registerClaims(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "claim-work",
		Method:        http.MethodPost,
		Path:          "/challenges/{challenge}/claims",
		Summary:       "Claim work on a challenge, or renew the claim that the user has on it",
		Description:   "Answers 200 when it renewed a claim. An open challenge moves to doing.",
		DefaultStatus: http.StatusCreated,
		Errors:        challengeWriteErrors,
	}, v.claimWork)
	huma.Register(api, huma.Operation{
		OperationID: "renew-claim",
		Method:      http.MethodPost,
		Path:        "/claims/{claim}/renew",
		Summary:     "Restart the time of the user's own claim",
		Errors:      challengeWriteErrors,
	}, v.renewClaim)
	huma.Register(api, huma.Operation{
		OperationID: "release-claim",
		Method:      http.MethodPost,
		Path:        "/claims/{claim}/release",
		Summary:     "End the user's own claim, or any claim as a captain",
		Description: "After the end, the user of the claim can still give it a result when it has none.",
		Errors:      teamErrors,
	}, v.releaseClaim)
}

func (v v1) claimWork(ctx context.Context, input *claimWorkInput) (*claimedWorkOutput, error) {
	var note *string
	var minutes *int64
	if input.Body != nil {
		note, minutes = input.Body.Note, input.Body.Minutes
	}
	claimed, renewed, err := v.service.ClaimWork(ctx, actorFrom(ctx), input.ChallengeID, note, minutes)
	if err != nil {
		return nil, err
	}
	status := http.StatusCreated
	if renewed {
		status = http.StatusOK
	}
	return &claimedWorkOutput{Status: status, Body: claimed}, nil
}

func (v v1) renewClaim(ctx context.Context, input *claimInput) (*claimOutput, error) {
	claim, err := v.service.RenewClaim(ctx, actorFrom(ctx), input.ClaimID)
	if err != nil {
		return nil, err
	}
	return &claimOutput{Body: claim}, nil
}

func (v v1) releaseClaim(ctx context.Context, input *releaseClaimInput) (*claimOutput, error) {
	var result string
	if input.Body != nil {
		result = input.Body.Result
	}
	claim, err := v.service.ReleaseClaim(ctx, actorFrom(ctx), input.ClaimID, result)
	if err != nil {
		return nil, err
	}
	return &claimOutput{Body: claim}, nil
}
