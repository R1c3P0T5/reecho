package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type completeWriteupInput struct {
	ChallengeID string `path:"challenge"`
	Body        struct {
		Version int64 `json:"version" minimum:"0" doc:"The version that was read"`
	}
}

type writeupCompletionOutput struct {
	Body struct {
		Completed *model.WriteupCompletion `json:"completed" doc:"Null while the writeup is not complete"`
	}
}

func (v v1) registerWriteupCompletions(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "complete-writeup",
		Method:      http.MethodPut,
		Path:        "/challenges/{challenge}/writeup/completion",
		Summary:     "Mark the writeup as complete",
		Description: "Answers 409 when there is a newer version than the given one, or no writeup. " +
			"A change with an API token takes the mark off again. API tokens may not mark.",
		Errors: challengeWriteErrors,
	}, v.completeWriteup)
	huma.Register(api, huma.Operation{
		OperationID: "reopen-writeup",
		Method:      http.MethodDelete,
		Path:        "/challenges/{challenge}/writeup/completion",
		Summary:     "Reopen a complete writeup",
		Description: "API tokens may not.",
		Errors:      challengeWriteErrors,
	}, v.reopenWriteup)
}

func (v v1) completeWriteup(ctx context.Context, input *completeWriteupInput) (*writeupCompletionOutput, error) {
	completion, err := v.service.CompleteWriteup(ctx, actorFrom(ctx), input.ChallengeID, input.Body.Version)
	if err != nil {
		return nil, err
	}
	var output writeupCompletionOutput
	output.Body.Completed = completion
	return &output, nil
}

func (v v1) reopenWriteup(ctx context.Context, input *challengeInput) (*writeupCompletionOutput, error) {
	if err := v.service.ReopenWriteup(ctx, actorFrom(ctx), input.ChallengeID); err != nil {
		return nil, err
	}
	return &writeupCompletionOutput{}, nil
}
