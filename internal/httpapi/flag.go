package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type saveFlagInput struct {
	Idempotent
	ChallengeID string `path:"challenge"`
	Body        struct {
		Text    string  `json:"text"`
		BasedOn []int64 `json:"based_on,omitempty" doc:"The numbers of the findings that it builds on, at most 20"`
	}
}

type judgeFlagInput struct {
	FlagID string `path:"flag"`
	Body   struct {
		From model.FlagStatus `json:"from" enum:"unsubmitted,accepted,rejected" doc:"The status that the judgment is based on"`
		To   model.FlagStatus `json:"to" enum:"unsubmitted,accepted,rejected" doc:"From unsubmitted to accepted or rejected, or from one of these back to unsubmitted"`
		Note string           `json:"note,omitempty" doc:"One line that says why. Shown without the text of the flag, so it must not hold a flag"`
	}
}

type flagOutput struct {
	Body model.Flag
}

type savedFlagOutput struct {
	Status int
	Body   model.SavedFlag
}

type flagsOutput struct {
	CacheControl string `header:"Cache-Control"`
	Body         []model.FlagWithText
}

func (v v1) registerFlags(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "save-flag",
		Method:        http.MethodPost,
		Path:          "/challenges/{challenge}/flags",
		Summary:       "Save a flag of a challenge for a member to check",
		Description:   "Answers 200 with the earlier flag, and changes nothing, when the challenge has the text already. A new flag moves an open, doing or stuck challenge to review.",
		DefaultStatus: http.StatusCreated,
		Errors:        challengeWriteErrors,
	}, v.saveFlag)
	huma.Register(api, huma.Operation{
		OperationID: "list-flags",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/flags",
		Summary:     "List the flags of a challenge with their text, oldest first",
		Errors:      teamErrors,
	}, v.flags)
	huma.Register(api, huma.Operation{
		OperationID: "judge-flag",
		Method:      http.MethodPut,
		Path:        "/flags/{flag}/status",
		Summary:     "Accept or reject a flag, or return it to unsubmitted",
		Description: "An accepted flag moves its challenge to solved. The last unsubmitted flag of a challenge in review moves it to doing when it is rejected. A flag back in unsubmitted moves a challenge that is not closed to review, unless another flag is accepted, or the challenge is solved and the flag was rejected or CTFd reports the solve.",
		Errors:      challengeWriteErrors,
	}, v.judgeFlag)
}

func (v v1) saveFlag(ctx context.Context, input *saveFlagInput) (*savedFlagOutput, error) {
	draft := model.FlagWithText{Text: input.Body.Text}
	draft.BasedOn = input.Body.BasedOn
	saved, created, err := v.service.SaveFlag(ctx, input.actor(ctx), input.ChallengeID, draft)
	if err != nil {
		return nil, err
	}
	output := &savedFlagOutput{Status: http.StatusOK, Body: saved}
	if created {
		output.Status = http.StatusCreated
	}
	return output, nil
}

func (v v1) flags(ctx context.Context, input *challengeInput) (*flagsOutput, error) {
	flags, err := v.service.Flags(ctx, actorFrom(ctx), input.ChallengeID)
	if err != nil {
		return nil, err
	}
	return &flagsOutput{CacheControl: "no-store", Body: flags}, nil
}

func (v v1) judgeFlag(ctx context.Context, input *judgeFlagInput) (*flagOutput, error) {
	body := input.Body
	flag, err := v.service.JudgeFlag(ctx, actorFrom(ctx), input.FlagID, body.From, body.To, body.Note)
	if err != nil {
		return nil, err
	}
	return &flagOutput{Body: flag}, nil
}
