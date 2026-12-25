package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type getWriteupInput struct {
	ChallengeID string `path:"challenge"`
	Version     int64  `query:"version" minimum:"1" doc:"An earlier version, instead of the current one"`
}

type saveWriteupInput struct {
	ChallengeID string `path:"challenge"`
	Body        struct {
		Version int64  `json:"version" minimum:"0" doc:"The version that the text is based on, 0 for the first write"`
		Text    string `json:"text" doc:"Markdown, the whole writeup"`
	}
}

type writeupOutput struct {
	Body model.Writeup
}

// A writeup can hold flags, so no cache keeps one.
type readWriteupOutput struct {
	CacheControl string `header:"Cache-Control"`
	Body         model.Writeup
}

func (v v1) registerWriteups(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-writeup",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/writeup",
		Summary:     "Get the writeup of a challenge",
		Description: "Before the first write, version is 0 and text is empty.",
		Errors:      teamErrors,
	}, v.writeup)
	huma.Register(api, huma.Operation{
		OperationID: "save-writeup",
		Method:      http.MethodPut,
		Path:        "/challenges/{challenge}/writeup",
		Summary:     "Write the writeup of a challenge",
		Description: "Answers 409 when there is a newer version than the given one. The current text changes nothing, whatever the version. Earlier versions are kept.",
		Errors:      challengeWriteErrors,
	}, v.saveWriteup)
}

func (v v1) writeup(ctx context.Context, input *getWriteupInput) (*readWriteupOutput, error) {
	writeup, err := v.service.Writeup(ctx, actorFrom(ctx), input.ChallengeID, input.Version)
	if err != nil {
		return nil, err
	}
	return &readWriteupOutput{CacheControl: "no-store", Body: writeup}, nil
}

func (v v1) saveWriteup(ctx context.Context, input *saveWriteupInput) (*writeupOutput, error) {
	writeup, err := v.service.SaveWriteup(ctx, actorFrom(ctx), input.ChallengeID, input.Body.Version, input.Body.Text)
	if err != nil {
		return nil, err
	}
	return &writeupOutput{Body: writeup}, nil
}
