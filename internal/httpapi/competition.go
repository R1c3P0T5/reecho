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
		Handle      string                  `json:"handle"`
		Name        string                  `json:"name"`
		StartsAt    *time.Time              `json:"starts_at" required:"false"`
		EndsAt      *time.Time              `json:"ends_at" required:"false"`
		Format      model.CompetitionFormat `json:"format,omitempty" doc:"jeopardy, attack_defense or other"`
		Website     string                  `json:"website,omitempty"`
		CTFtimeURL  string                  `json:"ctftime_url,omitempty"`
		Weight      *float64                `json:"weight" required:"false"`
		FlagFormat  string                  `json:"flag_format,omitempty"`
		TeamSize    *int64                  `json:"team_size" required:"false"`
		Links       []model.CompetitionLink `json:"links,omitempty" nullable:"false"`
		Description string                  `json:"description,omitempty"`
	}
}

type deletedCompetitionsOutput struct {
	Body []model.DeletedCompetition `nullable:"false"`
}

type competitionInput struct {
	CompetitionID string `path:"competition"`
}

type updateCompetitionInput struct {
	CompetitionID string `path:"competition"`
	Body          struct {
		Version     int64                                `json:"version" doc:"The version that the edit is based on"`
		Handle      nonNullEdit[string]                  `json:"handle,omitzero"`
		Name        string                               `json:"name"`
		StartsAt    *time.Time                           `json:"starts_at"`
		EndsAt      *time.Time                           `json:"ends_at"`
		Format      nonNullEdit[model.CompetitionFormat] `json:"format,omitzero" doc:"jeopardy, attack_defense, other, or empty to clear it"`
		Website     nonNullEdit[string]                  `json:"website,omitzero"`
		CTFtimeURL  nonNullEdit[string]                  `json:"ctftime_url,omitzero"`
		Weight      nullableEdit[float64]                `json:"weight,omitzero" doc:"null clears the weight"`
		FlagFormat  nonNullEdit[string]                  `json:"flag_format,omitzero"`
		TeamSize    nullableEdit[int64]                  `json:"team_size,omitzero" doc:"null removes the limit"`
		Links       nonNullEdit[[]model.CompetitionLink] `json:"links,omitzero" doc:"Replaces all links"`
		Description nonNullEdit[string]                  `json:"description,omitzero"`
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
		OperationID: "get-competition",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}",
		Summary:     "Get a competition",
		Errors:      teamErrors,
	}, v.competition)
	huma.Register(api, huma.Operation{
		OperationID: "update-competition",
		Method:      http.MethodPatch,
		Path:        "/competitions/{competition}",
		Summary:     "Replace the name and times of a competition, and the other given fields",
		Errors:      append([]int{http.StatusConflict}, teamErrors...),
	}, v.updateCompetition)
	huma.Register(api, huma.Operation{
		OperationID: "delete-competition",
		Method:      http.MethodDelete,
		Path:        "/competitions/{competition}",
		Summary:     "Delete a competition",
		Description: "A captain of the team can restore it for 30 days. Then it is removed with everything in it.",
		Errors:      teamErrors,
	}, v.deleteCompetition)
	huma.Register(api, huma.Operation{
		OperationID: "list-deleted-competitions",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/deleted-competitions",
		Summary:     "List the deleted competitions that a captain can restore",
		Errors:      teamErrors,
	}, v.deletedCompetitions)
	huma.Register(api, huma.Operation{
		OperationID: "restore-competition",
		Method:      http.MethodPost,
		Path:        "/competitions/{competition}/restore",
		Summary:     "Restore a deleted competition",
		Description: "The competition gets another handle when a new one has taken its own.",
		Errors:      teamErrors,
	}, v.restoreCompetition)
}

func (v v1) deletedCompetitions(ctx context.Context, input *teamInput) (*deletedCompetitionsOutput, error) {
	competitions, err := v.service.DeletedCompetitions(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &deletedCompetitionsOutput{Body: competitions}, nil
}

func (v v1) restoreCompetition(ctx context.Context, input *competitionInput) (*competitionOutput, error) {
	competition, err := v.service.RestoreCompetition(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	return &competitionOutput{Body: competition}, nil
}

func (v v1) competitions(ctx context.Context, input *teamInput) (*competitionsOutput, error) {
	competitions, err := v.service.Competitions(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &competitionsOutput{Body: competitions}, nil
}

func (v v1) createCompetition(ctx context.Context, input *createCompetitionInput) (*competitionOutput, error) {
	body := input.Body
	competition, err := v.service.CreateCompetition(ctx, actorFrom(ctx), model.Competition{
		CompetitionSummary: model.CompetitionSummary{
			TeamID:   input.TeamID,
			Handle:   body.Handle,
			Name:     body.Name,
			StartsAt: body.StartsAt,
			EndsAt:   body.EndsAt,
			Format:   body.Format,
		},
		Website:     body.Website,
		CTFtimeURL:  body.CTFtimeURL,
		Weight:      body.Weight,
		FlagFormat:  body.FlagFormat,
		TeamSize:    body.TeamSize,
		Links:       body.Links,
		Description: body.Description,
	})
	if err != nil {
		return nil, err
	}
	return &competitionOutput{Body: competition}, nil
}

func (v v1) competition(ctx context.Context, input *competitionInput) (*competitionOutput, error) {
	competition, err := v.service.Competition(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	return &competitionOutput{Body: competition}, nil
}

func (v v1) updateCompetition(ctx context.Context, input *updateCompetitionInput) (*competitionOutput, error) {
	body := input.Body
	competition, err := v.service.UpdateCompetition(ctx, actorFrom(ctx), input.CompetitionID, model.CompetitionEdit{
		Version:     body.Version,
		Name:        body.Name,
		StartsAt:    body.StartsAt,
		EndsAt:      body.EndsAt,
		Handle:      body.Handle.value,
		Format:      body.Format.value,
		Website:     body.Website.value,
		CTFtimeURL:  body.CTFtimeURL.value,
		Weight:      body.Weight.value,
		TeamSize:    body.TeamSize.value,
		FlagFormat:  body.FlagFormat.value,
		Links:       body.Links.value,
		Description: body.Description.value,
	})
	if err != nil {
		return nil, err
	}
	return &competitionOutput{Body: competition}, nil
}

func (v v1) deleteCompetition(ctx context.Context, input *competitionInput) (*struct{}, error) {
	return nil, v.service.DeleteCompetition(ctx, actorFrom(ctx), input.CompetitionID)
}
