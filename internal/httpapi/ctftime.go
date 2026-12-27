package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type ctftimeEventInput struct {
	Event string `query:"event" required:"true" doc:"The address of an event page on ctftime.org, or its number"`
}

type ctftimeLogoInput struct {
	TeamID string `path:"team"`
	Number int64  `path:"number" minimum:"1"`
}

type setCTFtimeLogoInput struct {
	CompetitionID string `path:"competition"`
	Body          struct {
		Event int64 `json:"event" minimum:"1" doc:"The number of the event on ctftime.org"`
	}
}

type ctftimeEventOutput struct {
	Body model.CTFtimeEvent
}

type ctftimeEventsOutput struct {
	Body []model.ListedCTFtimeEvent `nullable:"false"`
}

// registerCTFtime takes a limit for each route, so that neither uses up the attempts of the other.
func (v v1) registerCTFtime(api huma.API, limit func() huma.Middlewares) {
	huma.Register(api, huma.Operation{
		OperationID: "list-ctftime-events",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/ctftime-events",
		Summary:     "List the CTFtime events that are running or start soon",
		Description: "Each event names the competition of the team that links to it. " +
			"The server keeps the list of CTFtime for ten minutes.",
		Middlewares: limit(),
		Errors: append(
			[]int{http.StatusTooManyRequests, http.StatusServiceUnavailable}, teamErrors...),
	}, v.ctftimeEvents)
	huma.Register(api, huma.Operation{
		OperationID: "get-ctftime-event",
		Method:      http.MethodGet,
		Path:        "/ctftime-event",
		Summary:     "Read what a competition can take over from a CTFtime event",
		Description: "The server asks CTFtime once and stores nothing.",
		Middlewares: limit(),
		Errors: []int{
			http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound, http.StatusUnprocessableEntity,
			http.StatusTooManyRequests, http.StatusServiceUnavailable,
		},
	}, v.ctftimeEvent)
	// No limit of attempts: a page asks for many, and only events that the server knows reach CTFtime.
	huma.Register(api, huma.Operation{
		OperationID: "show-ctftime-logo",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/ctftime-events/{number}/logo",
		Summary:     "Show the logo of a CTFtime event",
		Description: "Only for an event that the server has listed or read. " +
			"The server fetches the picture from ctftime.org and keeps it in memory.",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"image/png": {}, "image/jpeg": {}, "image/gif": {}}},
			"304": {Description: "The client has the picture already"},
		},
		Errors: append([]int{http.StatusBadRequest, http.StatusServiceUnavailable}, teamErrors...),
	}, v.showCTFtimeLogo)
	huma.Register(api, huma.Operation{
		OperationID: "set-competition-logo-from-ctftime",
		Method:      http.MethodPut,
		Path:        "/competitions/{competition}/ctftime-logo",
		Summary:     "Take the logo of a CTFtime event as the logo of a competition",
		Middlewares: limit(),
		Errors: append([]int{
			http.StatusConflict, http.StatusUnprocessableEntity, http.StatusTooManyRequests,
			http.StatusServiceUnavailable, http.StatusInsufficientStorage,
		}, teamErrors...),
	}, v.setCTFtimeLogo)
}

func (v v1) showCTFtimeLogo(_ context.Context, input *ctftimeLogoInput) (*huma.StreamResponse, error) {
	open := func(ctx context.Context) (service.AttachmentContent, error) {
		return v.service.OpenCTFtimeLogo(ctx, actorFrom(ctx), input.TeamID, input.Number)
	}
	return v.answerContent(open, describePicture), nil
}

func (v v1) setCTFtimeLogo(ctx context.Context, input *setCTFtimeLogoInput) (*competitionOutput, error) {
	competition, err := v.service.SetCompetitionLogoFromCTFtime(
		ctx, actorFrom(ctx), input.CompetitionID, input.Body.Event)
	if err != nil {
		return nil, err
	}
	return &competitionOutput{Body: competition}, nil
}

func (v v1) ctftimeEvent(ctx context.Context, input *ctftimeEventInput) (*ctftimeEventOutput, error) {
	event, err := v.service.CTFtimeEvent(ctx, actorFrom(ctx), input.Event)
	if err != nil {
		return nil, err
	}
	return &ctftimeEventOutput{Body: event}, nil
}

func (v v1) ctftimeEvents(ctx context.Context, input *teamInput) (*ctftimeEventsOutput, error) {
	events, err := v.service.CTFtimeEvents(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &ctftimeEventsOutput{Body: events}, nil
}
