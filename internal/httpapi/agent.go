package httpapi

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type createAgentInput struct {
	TeamID string `path:"team"`
	Body   struct {
		Name          string     `json:"name" doc:"Shown next to the name of the owner on every change that the agent makes"`
		ReadOnly      bool       `json:"read_only,omitempty"`
		CompetitionID *string    `json:"competition,omitempty" doc:"The only competition that the token reaches, every one when absent"`
		ExpiresAt     *time.Time `json:"expires_at,omitempty" doc:"The token does not expire when absent"`
	}
}

type createdAgent struct {
	model.Agent
	Token string `json:"token"`
}

type createAgentOutput struct {
	Body createdAgent
}

type agentsOutput struct {
	Body []model.Agent
}

type agentInput struct {
	AgentID string `path:"agent"`
}

func (v v1) registerAgents(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-agents",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/agents",
		Summary:     "List the user's own agents in a team, or those of every member as a captain",
		Errors:      teamErrors,
	}, v.agents)
	huma.Register(api, huma.Operation{
		OperationID:   "create-agent",
		Method:        http.MethodPost,
		Path:          "/teams/{team}/agents",
		Summary:       "Create an agent and show its token once",
		DefaultStatus: http.StatusCreated,
		Errors:        append([]int{http.StatusConflict}, teamErrors...),
	}, v.createAgent)
	huma.Register(api, huma.Operation{
		OperationID: "revoke-agent",
		Method:      http.MethodDelete,
		Path:        "/agents/{agent}",
		Summary:     "Revoke the token of the user's own agent, or of any agent as a captain",
		Errors:      teamErrors,
	}, v.revokeAgent)
}

func (v v1) agents(ctx context.Context, input *teamInput) (*agentsOutput, error) {
	agents, err := v.service.Agents(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &agentsOutput{Body: agents}, nil
}

func (v v1) createAgent(ctx context.Context, input *createAgentInput) (*createAgentOutput, error) {
	agent, token, err := v.service.CreateAgent(ctx, actorFrom(ctx), model.Agent{
		TeamID:        input.TeamID,
		Name:          input.Body.Name,
		ReadOnly:      input.Body.ReadOnly,
		CompetitionID: input.Body.CompetitionID,
		ExpiresAt:     input.Body.ExpiresAt,
	})
	if err != nil {
		return nil, err
	}
	return &createAgentOutput{Body: createdAgent{agent, token}}, nil
}

func (v v1) revokeAgent(ctx context.Context, input *agentInput) (*struct{}, error) {
	return nil, v.service.RevokeAgent(ctx, actorFrom(ctx), input.AgentID)
}
