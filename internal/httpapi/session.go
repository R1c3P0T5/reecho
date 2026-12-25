package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type sessionsOutput struct {
	Body []model.Session
}

type sessionInput struct {
	SessionID string `path:"session"`
}

func (v v1) registerSessions(api huma.API) {
	errors := []int{http.StatusUnauthorized, http.StatusForbidden}
	huma.Register(api, huma.Operation{
		OperationID: "list-sessions",
		Method:      http.MethodGet,
		Path:        "/me/sessions",
		Summary:     "List the sessions of the logged-in user, the one of the request first",
		Errors:      errors,
	}, v.sessions)
	huma.Register(api, huma.Operation{
		OperationID: "end-session",
		Method:      http.MethodDelete,
		Path:        "/me/sessions/{session}",
		Summary:     "End a session of the logged-in user, which logs out when it is that of the request",
		Errors:      append([]int{http.StatusNotFound}, errors...),
	}, v.endSession)
	huma.Register(api, huma.Operation{
		OperationID: "end-other-sessions",
		Method:      http.MethodDelete,
		Path:        "/me/sessions",
		Summary:     "End every session of the logged-in user except that of the request",
		Errors:      errors,
	}, v.endOtherSessions)
}

func (v v1) sessions(ctx context.Context, _ *struct{}) (*sessionsOutput, error) {
	sessions, err := v.service.Sessions(ctx, actorFrom(ctx))
	if err != nil {
		return nil, err
	}
	return &sessionsOutput{Body: sessions}, nil
}

func (v v1) endSession(ctx context.Context, input *sessionInput) (*struct{}, error) {
	return nil, v.service.EndSession(ctx, actorFrom(ctx), input.SessionID)
}

func (v v1) endOtherSessions(ctx context.Context, _ *struct{}) (*struct{}, error) {
	return nil, v.service.EndOtherSessions(ctx, actorFrom(ctx))
}
