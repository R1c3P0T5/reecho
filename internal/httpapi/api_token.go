package httpapi

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type createAPITokenInput struct {
	TeamID string `path:"team"`
	Body   struct {
		Name          string     `json:"name" doc:"Shown next to the name of the owner on every change that the agent makes"`
		ReadOnly      bool       `json:"read_only,omitempty"`
		CompetitionID *string    `json:"competition,omitempty" doc:"The only competition that the token reaches, every one when absent"`
		ExpiresAt     *time.Time `json:"expires_at,omitempty" doc:"The token does not expire when absent"`
	}
}

type createdAPIToken struct {
	model.APIToken
	Token string `json:"token"`
}

type createAPITokenOutput struct {
	Body createdAPIToken
}

type apiTokensOutput struct {
	Body []model.APIToken
}

type apiTokenInput struct {
	APITokenID string `path:"agent"`
}

func (v v1) registerAPITokens(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-agents",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/agents",
		Summary:     "List the user's own agents in a team, or those of every member as a captain",
		Errors:      teamErrors,
	}, v.apiTokens)
	huma.Register(api, huma.Operation{
		OperationID:   "create-agent",
		Method:        http.MethodPost,
		Path:          "/teams/{team}/agents",
		Summary:       "Create an agent and show its token once",
		DefaultStatus: http.StatusCreated,
		Errors:        append([]int{http.StatusConflict}, teamErrors...),
	}, v.createAPIToken)
	huma.Register(api, huma.Operation{
		OperationID: "revoke-agent",
		Method:      http.MethodDelete,
		Path:        "/agents/{agent}",
		Summary:     "Revoke the token of the user's own agent, or of any agent as a captain",
		Errors:      teamErrors,
	}, v.revokeAPIToken)
}

func (v v1) apiTokens(ctx context.Context, input *teamInput) (*apiTokensOutput, error) {
	apiTokens, err := v.service.APITokens(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &apiTokensOutput{Body: apiTokens}, nil
}

func (v v1) createAPIToken(ctx context.Context, input *createAPITokenInput) (*createAPITokenOutput, error) {
	apiToken, token, err := v.service.CreateAPIToken(ctx, actorFrom(ctx), model.APIToken{
		TeamID:        input.TeamID,
		Name:          input.Body.Name,
		ReadOnly:      input.Body.ReadOnly,
		CompetitionID: input.Body.CompetitionID,
		ExpiresAt:     input.Body.ExpiresAt,
	})
	if err != nil {
		return nil, err
	}
	return &createAPITokenOutput{Body: createdAPIToken{apiToken, token}}, nil
}

func (v v1) revokeAPIToken(ctx context.Context, input *apiTokenInput) (*struct{}, error) {
	return nil, v.service.RevokeAPIToken(ctx, actorFrom(ctx), input.APITokenID)
}
