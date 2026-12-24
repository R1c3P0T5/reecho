package httpapi

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type createCompetitionInput struct {
	TeamID string `path:"team"`
	Body   struct {
		Handle   string     `json:"handle"`
		Name     string     `json:"name"`
		StartsAt *time.Time `json:"starts_at" required:"false"`
		EndsAt   *time.Time `json:"ends_at" required:"false"`
	}
}

type competitionInput struct {
	CompetitionID string `path:"competition"`
}

type updateCompetitionInput struct {
	CompetitionID string `path:"competition"`
	Body          struct {
		Handle   *string    `json:"handle,omitempty"`
		Name     string     `json:"name"`
		StartsAt *time.Time `json:"starts_at"`
		EndsAt   *time.Time `json:"ends_at"`
	}
}

type competitionOutput struct {
	Body model.Competition
}

type competitionsOutput struct {
	Body []model.CompetitionSummary
}

func (v v1) registerCompetitions(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-competitions",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/competitions",
		Summary:     "List the competitions of a team",
		Errors:      teamErrors,
	}, v.competitions)
	huma.Register(api, huma.Operation{
		OperationID:   "create-competition",
		Method:        http.MethodPost,
		Path:          "/teams/{team}/competitions",
		Summary:       "Create a competition",
		DefaultStatus: http.StatusCreated,
		Errors:        append([]int{http.StatusConflict}, teamErrors...),
	}, v.createCompetition)
	huma.Register(api, huma.Operation{
		OperationID: "update-competition",
		Method:      http.MethodPatch,
		Path:        "/competitions/{competition}",
		Summary:     "Replace the name and times of a competition, and the handle if given",
		Errors:      append([]int{http.StatusConflict}, teamErrors...),
	}, v.updateCompetition)
	huma.Register(api, huma.Operation{
		OperationID: "delete-competition",
		Method:      http.MethodDelete,
		Path:        "/competitions/{competition}",
		Summary:     "Delete a competition",
		Errors:      teamErrors,
	}, v.deleteCompetition)
}

func (v v1) competitions(ctx context.Context, input *teamInput) (*competitionsOutput, error) {
	competitions, err := v.service.Competitions(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &competitionsOutput{Body: competitions}, nil
}

func (v v1) createCompetition(ctx context.Context, input *createCompetitionInput) (*competitionOutput, error) {
	competition, err := v.service.CreateCompetition(ctx, actorFrom(ctx), model.Competition{CompetitionSummary: model.CompetitionSummary{
		TeamID:   input.TeamID,
		Handle:   input.Body.Handle,
		Name:     input.Body.Name,
		StartsAt: input.Body.StartsAt,
		EndsAt:   input.Body.EndsAt,
	}})
	if err != nil {
		return nil, err
	}
	return &competitionOutput{Body: competition}, nil
}

func (v v1) updateCompetition(ctx context.Context, input *updateCompetitionInput) (*competitionOutput, error) {
	competition, err := v.service.UpdateCompetition(ctx, actorFrom(ctx), input.CompetitionID, model.CompetitionEdit{
		Handle:   input.Body.Handle,
		Name:     input.Body.Name,
		StartsAt: input.Body.StartsAt,
		EndsAt:   input.Body.EndsAt,
	})
	if err != nil {
		return nil, err
	}
	return &competitionOutput{Body: competition}, nil
}

func (v v1) deleteCompetition(ctx context.Context, input *competitionInput) (*struct{}, error) {
	return nil, v.service.DeleteCompetition(ctx, actorFrom(ctx), input.CompetitionID)
}
