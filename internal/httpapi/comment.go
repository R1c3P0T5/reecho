package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type commentInput struct {
	Idempotent
	ChallengeID string `path:"challenge"`
	Body        struct {
		Text    string `json:"text" doc:"Markdown. @name outside code notifies that member of the team, at most 10 members"`
		Finding *int64 `json:"finding,omitempty" doc:"The number of the finding that the comment is about, instead of the challenge"`
	}
}

type commentOutput struct {
	Body model.Comment
}

func (v v1) registerComments(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "add-comment",
		Method:        http.MethodPost,
		Path:          "/challenges/{challenge}/comments",
		Summary:       "Comment on a challenge or on one of its findings",
		DefaultStatus: http.StatusCreated,
		Errors:        challengeWriteErrors,
	}, v.addComment)
}

func (v v1) addComment(ctx context.Context, input *commentInput) (*commentOutput, error) {
	comment, err := v.service.AddComment(ctx, input.actor(ctx), input.ChallengeID, input.Body.Finding, input.Body.Text)
	if err != nil {
		return nil, err
	}
	return &commentOutput{Body: comment}, nil
}
