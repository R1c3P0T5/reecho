package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
)

type assigneeInput struct {
	ChallengeID string `path:"challenge"`
	UserID      string `path:"user"`
}

func (v v1) registerAssignees(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "assign-challenge",
		Method:      http.MethodPut,
		Path:        "/challenges/{challenge}/assignees/{user}",
		Summary:     "Assign a member to a challenge",
		Errors:      teamErrors,
	}, v.assign)
	huma.Register(api, huma.Operation{
		OperationID: "unassign-challenge",
		Method:      http.MethodDelete,
		Path:        "/challenges/{challenge}/assignees/{user}",
		Summary:     "Remove a member from the assignees of a challenge",
		Errors:      teamErrors,
	}, v.unassign)
}

func (v v1) assign(ctx context.Context, input *assigneeInput) (*struct{}, error) {
	return nil, v.service.Assign(ctx, actorFrom(ctx), input.ChallengeID, input.UserID)
}

func (v v1) unassign(ctx context.Context, input *assigneeInput) (*struct{}, error) {
	return nil, v.service.Unassign(ctx, actorFrom(ctx), input.ChallengeID, input.UserID)
}
