package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type systemLogInput struct {
	Filter model.SystemLogFilter `query:"filter" enum:"failed_logins,account_changes,team_changes" doc:"Return one group of events instead of all"`
	Before int64                 `query:"before" minimum:"1" doc:"Return the events before this ID instead of the newest"`
	Limit  int                   `query:"limit" minimum:"1" maximum:"200" default:"50"`
}

type systemLogOutput struct {
	CacheControl string `header:"Cache-Control"`
	Body         struct {
		Events []model.SystemEvent `json:"events"`
		More   bool                `json:"more"`
	}
}

func (v v1) registerSystemLog(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-system-events",
		Method:      http.MethodGet,
		Path:        "/system/log",
		Summary:     "List the events of accounts, newest first, for system administrators",
		Errors:      []int{http.StatusUnauthorized, http.StatusForbidden},
	}, v.systemLog)
}

func (v v1) systemLog(ctx context.Context, input *systemLogInput) (*systemLogOutput, error) {
	events, more, err := v.service.SystemLog(ctx, actorFrom(ctx), input.Filter, input.Before, input.Limit)
	if err != nil {
		return nil, err
	}
	var output systemLogOutput
	output.CacheControl = "no-store"
	output.Body.Events, output.Body.More = events, more
	return &output, nil
}
