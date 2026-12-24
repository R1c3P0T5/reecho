package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var teamErrors = []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound}

type teamInput struct {
	TeamID string `path:"team"`
}

type teamNameBody struct {
	Name string `json:"name"`
}

type createTeamInput struct {
	Body teamNameBody
}

type renameTeamInput struct {
	TeamID string `path:"team"`
	Body   teamNameBody
}

type teamOutput struct {
	Body model.Team
}

func (v v1) registerTeams(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "create-team",
		Method:        http.MethodPost,
		Path:          "/teams",
		Summary:       "Create a team and become its captain",
		DefaultStatus: http.StatusCreated,
		Errors:        []int{http.StatusUnauthorized, http.StatusForbidden},
	}, v.createTeam)
	huma.Register(api, huma.Operation{
		OperationID: "get-team",
		Method:      http.MethodGet,
		Path:        "/teams/{team}",
		Summary:     "Get a team and its members",
		Errors:      teamErrors,
	}, v.team)
	huma.Register(api, huma.Operation{
		OperationID: "rename-team",
		Method:      http.MethodPatch,
		Path:        "/teams/{team}",
		Summary:     "Rename a team",
		Errors:      teamErrors,
	}, v.renameTeam)
}

func (v v1) createTeam(ctx context.Context, input *createTeamInput) (*teamOutput, error) {
	team, err := v.service.CreateTeam(ctx, actorFrom(ctx), input.Body.Name)
	if err != nil {
		return nil, err
	}
	return &teamOutput{Body: team}, nil
}

func (v v1) team(ctx context.Context, input *teamInput) (*teamOutput, error) {
	team, err := v.service.Team(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &teamOutput{Body: team}, nil
}

func (v v1) renameTeam(ctx context.Context, input *renameTeamInput) (*teamOutput, error) {
	team, err := v.service.RenameTeam(ctx, actorFrom(ctx), input.TeamID, input.Body.Name)
	if err != nil {
		return nil, err
	}
	return &teamOutput{Body: team}, nil
}
