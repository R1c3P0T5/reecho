package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

var challengeWriteErrors = append([]int{http.StatusConflict}, teamErrors...)

type createChallengeInput struct {
	Idempotent
	CompetitionID string `path:"competition"`
	Body          struct {
		Name        string `json:"name"`
		Category    string `json:"category,omitempty"`
		Author      string `json:"author,omitempty"`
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
		Version     int64               `json:"version" doc:"The version that the edit is based on"`
		Name        nonNullEdit[string] `json:"name,omitzero"`
		Category    nonNullEdit[string] `json:"category,omitzero"`
		Author      nonNullEdit[string] `json:"author,omitzero"`
		Points      nullableEdit[int64] `json:"points,omitzero" doc:"null clears the points"`
		Description nonNullEdit[string] `json:"description,omitzero"`
		Connection  nonNullEdit[string] `json:"connection,omitzero"`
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
		Errors:        challengeWriteErrors,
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
		Summary:     "Delete a challenge that CTFd does not manage",
		Errors:      challengeWriteErrors,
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
	draft.Name, draft.Category, draft.Author = input.Body.Name, input.Body.Category, input.Body.Author
	draft.Points, draft.Connection = input.Body.Points, input.Body.Connection
	challenge, err := v.service.CreateChallenge(ctx, input.actor(ctx), draft)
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
		Name:        input.Body.Name.value,
		Category:    input.Body.Category.value,
		Author:      input.Body.Author.value,
		Description: input.Body.Description.value,
		Connection:  input.Body.Connection.value,
		Points:      input.Body.Points.value,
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

type challengePictureInput struct {
	ChallengeID string `path:"challenge" doc:"ID of the challenge"`
	SHA256      string `path:"sha256" pattern:"^[0-9a-f]{64}$" doc:"sha256 of a picture of the challenge"`
}

func (v v1) registerChallengePictures(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "show-challenge-picture",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/pictures/{sha256}/image",
		Summary:     "Show one picture of the description or a hint of a challenge",
		Description: "Only for those in the pictures of the challenge.",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"image/png": {}, "image/jpeg": {}, "image/gif": {}}},
			"304": {Description: "The client has the picture already"},
		},
		Errors: append([]int{http.StatusBadRequest}, teamErrors...),
	}, v.showChallengePicture)
}

func (v v1) showChallengePicture(_ context.Context, input *challengePictureInput) (*huma.StreamResponse, error) {
	open := func(ctx context.Context) (service.AttachmentContent, error) {
		return v.service.OpenChallengePicture(ctx, actorFrom(ctx), input.ChallengeID, input.SHA256)
	}
	return v.answerContent(open, describePicture), nil
}
