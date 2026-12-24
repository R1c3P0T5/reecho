package httpapi

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var challengeWriteErrors = append([]int{http.StatusConflict}, teamErrors...)

type createChallengeInput struct {
	CompetitionID string `path:"competition"`
	Body          struct {
		Name        string `json:"name"`
		Category    string `json:"category,omitempty"`
		Points      *int64 `json:"points" required:"false"`
		Description string `json:"description,omitempty"`
		Connection  string `json:"connection,omitempty"`
	}
}

type challengeInput struct {
	ChallengeID string `path:"challenge"`
}

type editChallengeInput struct {
	ChallengeID string `path:"challenge"`
	Body        struct {
		Version     int64      `json:"version" doc:"The version that the edit is based on"`
		Name        *string    `json:"name,omitempty"`
		Category    *string    `json:"category,omitempty"`
		Points      pointsEdit `json:"points,omitzero" doc:"null clears the points"`
		Description *string    `json:"description,omitempty"`
		Connection  *string    `json:"connection,omitempty"`
	}
}

type moveChallengeInput struct {
	ChallengeID string `path:"challenge"`
	Body        struct {
		From model.ChallengeState `json:"from" enum:"open,doing,stuck,review,solved,closed"`
		To   model.ChallengeState `json:"to" enum:"open,doing,stuck,review,solved,closed"`
		Note string               `json:"note,omitempty" doc:"Replaces the state note, required to close. Kept in the event log of the team, so it must not hold a flag"`
	}
}

// pointsEdit tells null, which clears the points, from an absent field.
type pointsEdit struct {
	points **int64
}

func (e *pointsEdit) UnmarshalJSON(data []byte) error {
	e.points = new(*int64)
	return json.Unmarshal(data, e.points)
}

func (pointsEdit) Schema(huma.Registry) *huma.Schema {
	return &huma.Schema{Type: huma.TypeInteger, Format: "int64", Nullable: true}
}

type challengeOutput struct {
	Body model.Challenge
}

type challengeWithCursorOutput struct {
	Body struct {
		Cursor int64 `json:"cursor"`
		model.Challenge
	}
}

type boardOutput struct {
	Body model.Board
}

func (v v1) registerChallenges(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-board",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/board",
		Summary:     "Get a competition and all its challenges",
		Errors:      teamErrors,
	}, v.board)
	huma.Register(api, huma.Operation{
		OperationID:   "create-challenge",
		Method:        http.MethodPost,
		Path:          "/competitions/{competition}/challenges",
		Summary:       "Create a challenge",
		DefaultStatus: http.StatusCreated,
		Errors:        teamErrors,
	}, v.createChallenge)
	huma.Register(api, huma.Operation{
		OperationID: "get-challenge",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}",
		Summary:     "Get a challenge",
		Errors:      teamErrors,
	}, v.challenge)
	huma.Register(api, huma.Operation{
		OperationID: "edit-challenge",
		Method:      http.MethodPatch,
		Path:        "/challenges/{challenge}",
		Summary:     "Change the given fields of a challenge",
		Errors:      challengeWriteErrors,
	}, v.editChallenge)
	huma.Register(api, huma.Operation{
		OperationID: "move-challenge",
		Method:      http.MethodPut,
		Path:        "/challenges/{challenge}/state",
		Summary:     "Move a challenge to a state",
		Errors:      challengeWriteErrors,
	}, v.moveChallenge)
	huma.Register(api, huma.Operation{
		OperationID: "delete-challenge",
		Method:      http.MethodDelete,
		Path:        "/challenges/{challenge}",
		Summary:     "Delete a challenge",
		Errors:      teamErrors,
	}, v.deleteChallenge)
}

func (v v1) board(ctx context.Context, input *competitionInput) (*boardOutput, error) {
	board, err := v.service.Board(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	return &boardOutput{Body: board}, nil
}

func (v v1) createChallenge(ctx context.Context, input *createChallengeInput) (*challengeOutput, error) {
	draft := model.Challenge{CompetitionID: input.CompetitionID, Description: input.Body.Description}
	draft.Name, draft.Category = input.Body.Name, input.Body.Category
	draft.Points, draft.Connection = input.Body.Points, input.Body.Connection
	challenge, err := v.service.CreateChallenge(ctx, actorFrom(ctx), draft)
	if err != nil {
		return nil, err
	}
	return &challengeOutput{Body: challenge}, nil
}

func (v v1) challenge(ctx context.Context, input *challengeInput) (*challengeWithCursorOutput, error) {
	challenge, cursor, err := v.service.Challenge(ctx, actorFrom(ctx), input.ChallengeID)
	if err != nil {
		return nil, err
	}
	var output challengeWithCursorOutput
	output.Body.Cursor, output.Body.Challenge = cursor, challenge
	return &output, nil
}

func (v v1) editChallenge(ctx context.Context, input *editChallengeInput) (*challengeOutput, error) {
	challenge, err := v.service.EditChallenge(ctx, actorFrom(ctx), input.ChallengeID, model.ChallengeEdit{
		Version:     input.Body.Version,
		Name:        input.Body.Name,
		Category:    input.Body.Category,
		Description: input.Body.Description,
		Connection:  input.Body.Connection,
		Points:      input.Body.Points.points,
	})
	if err != nil {
		return nil, err
	}
	return &challengeOutput{Body: challenge}, nil
}

func (v v1) moveChallenge(ctx context.Context, input *moveChallengeInput) (*challengeOutput, error) {
	body := input.Body
	challenge, err := v.service.MoveChallenge(ctx, actorFrom(ctx), input.ChallengeID, body.From, body.To, body.Note)
	if err != nil {
		return nil, err
	}
	return &challengeOutput{Body: challenge}, nil
}

func (v v1) deleteChallenge(ctx context.Context, input *challengeInput) (*struct{}, error) {
	return nil, v.service.DeleteChallenge(ctx, actorFrom(ctx), input.ChallengeID)
}
