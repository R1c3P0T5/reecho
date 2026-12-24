package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type teamEventsInput struct {
	TeamID      string `path:"team"`
	ChallengeID string `query:"challenge" doc:"Return only the events of this challenge"`
	Since       int64  `query:"since" minimum:"0" doc:"Return the events after this seq"`
	Limit       int    `query:"limit" minimum:"1" maximum:"200" default:"50"`
}

type teamEventsOutput struct {
	Body model.EventPage
}

type challengeEventsInput struct {
	ChallengeID string `path:"challenge"`
	Before      int64  `query:"before" minimum:"1" doc:"Return the events before this seq instead of the newest"`
	Limit       int    `query:"limit" minimum:"1" maximum:"200" default:"50"`
}

type challengeEventsOutput struct {
	Body struct {
		Events []model.Event `json:"events"`
		More   bool          `json:"more"`
	}
}

func (v v1) registerEvents(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-team-events",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/events",
		Summary:     "List the events of a team, oldest first",
		Errors:      teamErrors,
	}, v.teamEvents)
	huma.Register(api, huma.Operation{
		OperationID: "list-challenge-events",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/events",
		Summary:     "List the events of a challenge, newest first",
		Errors:      teamErrors,
	}, v.challengeEvents)
}

func (v v1) teamEvents(ctx context.Context, input *teamEventsInput) (*teamEventsOutput, error) {
	page, err := v.service.TeamEvents(ctx, actorFrom(ctx), input.TeamID, input.ChallengeID, input.Since, input.Limit)
	if err != nil {
		return nil, err
	}
	return &teamEventsOutput{Body: page}, nil
}

func (v v1) challengeEvents(ctx context.Context, input *challengeEventsInput) (*challengeEventsOutput, error) {
	events, more, err := v.service.ChallengeEvents(ctx, actorFrom(ctx), input.ChallengeID, input.Before, input.Limit)
	if err != nil {
		return nil, err
	}
	var output challengeEventsOutput
	output.Body.Events, output.Body.More = events, more
	return &output, nil
}
