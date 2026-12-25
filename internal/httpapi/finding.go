package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type addFindingInput struct {
	Idempotent
	ChallengeID string `path:"challenge"`
	Body        struct {
		Title   string  `json:"title" doc:"One line that says what was found"`
		Body    string  `json:"body,omitempty" doc:"Markdown"`
		BasedOn []int64 `json:"based_on,omitempty" doc:"The numbers of the earlier findings that it builds on, at most 20"`
	}
}

type findingInput struct {
	ChallengeID string `path:"challenge"`
	Number      int64  `path:"finding"`
}

type editFindingInput struct {
	ChallengeID string `path:"challenge"`
	Number      int64  `path:"finding"`
	Body        struct {
		Version int64                `json:"version" doc:"The version that the edit is based on"`
		Title   nonNullEdit[string]  `json:"title,omitzero"`
		Body    nonNullEdit[string]  `json:"body,omitzero" doc:"Markdown"`
		BasedOn nonNullEdit[[]int64] `json:"based_on,omitzero" doc:"At most 20 numbers. An empty list clears it"`
	}
}

type judgeFindingInput struct {
	Idempotent
	ChallengeID string `path:"challenge"`
	Number      int64  `path:"finding"`
	Body        struct {
		Version     int64               `json:"version" doc:"The version that the verdict is about"`
		Status      model.FindingStatus `json:"status" enum:"open,confirmed,closed"`
		Reason      *model.CloseReason  `json:"reason,omitempty" enum:"dead_end,invalid,duplicate" doc:"Required to close"`
		DuplicateOf *int64              `json:"duplicate_of,omitempty" doc:"The number of the original finding, required for a duplicate"`
		Note        string              `json:"note" doc:"One line that says why"`
	}
}

type undoVerdictInput struct {
	ChallengeID string `path:"challenge"`
	Number      int64  `path:"finding"`
	Version     int64  `path:"verdict" doc:"The version of the verdict"`
}

type findingOutput struct {
	Body model.Finding
}

type findingRevisionsOutput struct {
	Body []model.FindingRevision
}

func (v v1) registerFindings(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID:   "add-finding",
		Method:        http.MethodPost,
		Path:          "/challenges/{challenge}/findings",
		Summary:       "Add a finding to a challenge",
		DefaultStatus: http.StatusCreated,
		Errors:        challengeWriteErrors,
	}, v.addFinding)
	huma.Register(api, huma.Operation{
		OperationID: "edit-finding",
		Method:      http.MethodPatch,
		Path:        "/challenges/{challenge}/findings/{finding}",
		Summary:     "Change the given fields of an open finding",
		Errors:      challengeWriteErrors,
	}, v.editFinding)
	huma.Register(api, huma.Operation{
		OperationID: "list-finding-revisions",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/findings/{finding}/revisions",
		Summary:     "List the content that each edit of a finding replaced, oldest first",
		Errors:      teamErrors,
	}, v.findingRevisions)
	huma.Register(api, huma.Operation{
		OperationID:   "judge-finding",
		Method:        http.MethodPost,
		Path:          "/challenges/{challenge}/findings/{finding}/verdicts",
		Summary:       "Confirm, close, overturn or reopen a finding",
		DefaultStatus: http.StatusCreated,
		Errors:        challengeWriteErrors,
	}, v.judgeFinding)
	huma.Register(api, huma.Operation{
		OperationID: "undo-verdict",
		Method:      http.MethodPost,
		Path:        "/challenges/{challenge}/findings/{finding}/verdicts/{verdict}/undo",
		Summary:     "Undo the verdict of the actor or their client that is the last change of a finding, shortly after giving it",
		Errors:      challengeWriteErrors,
	}, v.undoVerdict)
}

func (v v1) addFinding(ctx context.Context, input *addFindingInput) (*findingOutput, error) {
	draft := model.Finding{Title: input.Body.Title, Body: input.Body.Body, BasedOn: input.Body.BasedOn}
	finding, err := v.service.AddFinding(ctx, input.actor(ctx), input.ChallengeID, draft)
	if err != nil {
		return nil, err
	}
	return &findingOutput{Body: finding}, nil
}

func (v v1) editFinding(ctx context.Context, input *editFindingInput) (*findingOutput, error) {
	edit := model.FindingEdit{Version: input.Body.Version, Title: input.Body.Title.value, Body: input.Body.Body.value}
	if basedOn := input.Body.BasedOn.value; basedOn != nil {
		edit.BasedOn = *basedOn
	}
	finding, err := v.service.EditFinding(ctx, actorFrom(ctx), input.ChallengeID, input.Number, edit)
	if err != nil {
		return nil, err
	}
	return &findingOutput{Body: finding}, nil
}

func (v v1) findingRevisions(ctx context.Context, input *findingInput) (*findingRevisionsOutput, error) {
	revisions, err := v.service.FindingRevisions(ctx, actorFrom(ctx), input.ChallengeID, input.Number)
	if err != nil {
		return nil, err
	}
	return &findingRevisionsOutput{Body: revisions}, nil
}

func (v v1) judgeFinding(ctx context.Context, input *judgeFindingInput) (*findingOutput, error) {
	body := input.Body
	finding, err := v.service.JudgeFinding(ctx, input.actor(ctx), input.ChallengeID, body.Version, model.Verdict{
		Finding:     input.Number,
		Status:      body.Status,
		Reason:      body.Reason,
		DuplicateOf: body.DuplicateOf,
		Note:        body.Note,
	})
	if err != nil {
		return nil, err
	}
	return &findingOutput{Body: finding}, nil
}

func (v v1) undoVerdict(ctx context.Context, input *undoVerdictInput) (*findingOutput, error) {
	finding, err := v.service.UndoVerdict(ctx, actorFrom(ctx), input.ChallengeID, input.Number, input.Version)
	if err != nil {
		return nil, err
	}
	return &findingOutput{Body: finding}, nil
}
