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

type createTeamInput struct {
	Body struct {
		Handle string `json:"handle"`
		Name   string `json:"name"`
	}
}

type updateTeamInput struct {
	TeamID string `path:"team"`
	Body   struct {
		Handle       *string `json:"handle,omitempty"`
		Name         *string `json:"name,omitempty"`
		ClaimMinutes *int64  `json:"claim_minutes,omitempty" doc:"How long work on a challenge lasts without a write, from 15 to 1440"`
	}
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
		Errors:        []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusConflict},
	}, v.createTeam)
	huma.Register(api, huma.Operation{
		OperationID: "get-team",
		Method:      http.MethodGet,
		Path:        "/teams/{team}",
		Summary:     "Get a team and its members",
		Errors:      teamErrors,
	}, v.team)
	huma.Register(api, huma.Operation{
		OperationID: "update-team",
		Method:      http.MethodPatch,
		Path:        "/teams/{team}",
		Summary:     "Change the given fields of a team",
		Errors:      append([]int{http.StatusConflict}, teamErrors...),
	}, v.updateTeam)
	huma.Register(api, huma.Operation{
		OperationID:   "delete-team",
		Method:        http.MethodDelete,
		Path:          "/teams/{team}",
		Summary:       "Delete a team",
		Description:   "A captain can restore it for 30 days. Then it is removed with everything in it.",
		DefaultStatus: http.StatusNoContent,
		Errors:        teamErrors,
	}, v.deleteTeam)
	huma.Register(api, huma.Operation{
		OperationID: "list-deleted-teams",
		Method:      http.MethodGet,
		Path:        "/teams/deleted",
		Summary:     "List the deleted teams that the user can restore",
		Errors:      []int{http.StatusUnauthorized, http.StatusForbidden},
	}, v.deletedTeams)
	huma.Register(api, huma.Operation{
		OperationID: "restore-team",
		Method:      http.MethodPost,
		Path:        "/teams/{team}/restore",
		Summary:     "Restore a deleted team",
		Description: "The team gets another handle when a new team has taken its own.",
		Errors:      teamErrors,
	}, v.restoreTeam)
}

func (v v1) createTeam(ctx context.Context, input *createTeamInput) (*teamOutput, error) {
	team, err := v.service.CreateTeam(ctx, actorFrom(ctx), model.Team{Handle: input.Body.Handle, Name: input.Body.Name})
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

func (v v1) updateTeam(ctx context.Context, input *updateTeamInput) (*teamOutput, error) {
	team, err := v.service.UpdateTeam(ctx, actorFrom(ctx), input.TeamID, model.TeamEdit{
		Handle:       input.Body.Handle,
		Name:         input.Body.Name,
		ClaimMinutes: input.Body.ClaimMinutes,
	})
	if err != nil {
		return nil, err
	}
	return &teamOutput{Body: team}, nil
}

func (v v1) deleteTeam(ctx context.Context, input *teamInput) (*struct{}, error) {
	return nil, v.service.DeleteTeam(ctx, actorFrom(ctx), input.TeamID)
}

type deletedTeamsOutput struct {
	Body struct {
		Teams []model.DeletedTeam `json:"teams"`
	}
}

func (v v1) deletedTeams(ctx context.Context, _ *struct{}) (*deletedTeamsOutput, error) {
	teams, err := v.service.DeletedTeams(ctx, actorFrom(ctx))
	if err != nil {
		return nil, err
	}
	output := &deletedTeamsOutput{}
	output.Body.Teams = teams
	return output, nil
}

func (v v1) restoreTeam(ctx context.Context, input *teamInput) (*teamOutput, error) {
	team, err := v.service.RestoreTeam(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &teamOutput{Body: team}, nil
}
