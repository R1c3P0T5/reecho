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
		Note    *string             `json:"note,omitempty" doc:"One line on what the work is. When absent, that of the renewed claim, unless its finding changes. Kept with the claim, so it must not hold a flag"`
		Finding nullableEdit[int64] `json:"finding,omitzero" doc:"The number of the finding that the work is about, null for the challenge as a whole. When absent, that of the renewed claim, or null"`
		Minutes *int64              `json:"minutes,omitempty" doc:"The time until the claim expires: when absent, the minutes that the claim was given, or else the claim_minutes of the team"`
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

type teamClaimsOutput struct {
	Body []model.TeamClaim `nullable:"false"`
}

func (v v1) registerClaims(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-team-claims",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/claims",
		Summary:     "List the active claims in the competitions of a team",
		Errors:      teamErrors,
	}, v.teamClaims)
	huma.Register(api, huma.Operation{
		OperationID:   "claim-work",
		Method:        http.MethodPost,
		Path:          "/challenges/{challenge}/claims",
		Summary:       "Claim work on a challenge, or renew the claim that the user has on it",
		Description:   "Answers 200 when it renewed a claim. An open challenge reads as doing while a claim on it is active.",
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

func (v v1) teamClaims(ctx context.Context, input *teamInput) (*teamClaimsOutput, error) {
	claims, err := v.service.TeamClaims(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &teamClaimsOutput{Body: claims}, nil
}

func (v v1) claimWork(ctx context.Context, input *claimWorkInput) (*claimedWorkOutput, error) {
	var note *string
	var finding **int64
	var minutes *int64
	if input.Body != nil {
		note, finding, minutes = input.Body.Note, input.Body.Finding.value, input.Body.Minutes
	}
	claimed, renewed, err := v.service.ClaimWork(ctx, actorFrom(ctx), input.ChallengeID, note, finding, minutes)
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
