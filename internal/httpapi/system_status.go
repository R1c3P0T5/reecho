package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type systemStatusOutput struct {
	CacheControl string `header:"Cache-Control"`
	Body         model.SystemStatus
}

func (v v1) registerSystemStatus(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-system-status",
		Method:      http.MethodGet,
		Path:        "/system/status",
		Summary:     "Get the problems and facts of the server, for system administrators",
		Errors:      []int{http.StatusUnauthorized, http.StatusForbidden},
	}, v.systemStatus)
}

func (v v1) systemStatus(ctx context.Context, _ *struct{}) (*systemStatusOutput, error) {
	status, err := v.service.SystemStatus(ctx, actorFrom(ctx))
	if err != nil {
		return nil, err
	}
	return &systemStatusOutput{CacheControl: "no-store", Body: status}, nil
}
