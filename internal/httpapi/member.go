package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type memberInput struct {
	TeamID string `path:"team"`
	UserID string `path:"user"`
}

type setMemberRoleInput struct {
	TeamID string `path:"team"`
	UserID string `path:"user"`
	Body   struct {
		Role model.Role `json:"role" enum:"captain,member"`
	}
}

func (v v1) registerMembers(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "set-member-role",
		Method:      http.MethodPatch,
		Path:        "/teams/{team}/members/{user}",
		Summary:     "Set the role of a member",
		Errors:      append([]int{http.StatusConflict}, teamErrors...),
	}, v.setMemberRole)
	huma.Register(api, huma.Operation{
		OperationID: "remove-member",
		Method:      http.MethodDelete,
		Path:        "/teams/{team}/members/{user}",
		Summary:     "Remove a member or leave the team",
		Errors:      append([]int{http.StatusConflict}, teamErrors...),
	}, v.removeMember)
}

func (v v1) setMemberRole(ctx context.Context, input *setMemberRoleInput) (*teamOutput, error) {
	team, err := v.service.SetMemberRole(ctx, actorFrom(ctx), input.TeamID, input.UserID, input.Body.Role)
	if err != nil {
		return nil, err
	}
	return &teamOutput{Body: team}, nil
}

func (v v1) removeMember(ctx context.Context, input *memberInput) (*struct{}, error) {
	return nil, v.service.RemoveMember(ctx, actorFrom(ctx), input.TeamID, input.UserID)
}
