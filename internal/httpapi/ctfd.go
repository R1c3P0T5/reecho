package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type setPlatformConnectionInput struct {
	CompetitionID string `path:"competition"`
	Body          struct {
		URL             string                   `json:"url" doc:"Address of the CTFd front page"`
		CredentialKind  model.CTFdCredentialKind `json:"credential_kind" enum:"token,session"`
		Credential      string                   `json:"credential" doc:"The access token, or the value of the session cookie of a logged-in browser. Stored encrypted and never returned"`
		IntervalMinutes int                      `json:"interval_minutes,omitempty" minimum:"1" maximum:"60" default:"5" doc:"Minutes between two syncs while the competition runs"`
	}
}

type platformConnectionOutput struct {
	Body model.PlatformConnection
}

type platformOverviewOutput struct {
	Body model.PlatformOverview
}

type platformSyncOutput struct {
	Body model.PlatformSync
}

func (v v1) registerCTFd(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-platform-overview",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/platform",
		Summary:     "Get the CTFd connection of a competition, and whether the server can store one",
		Errors:      teamErrors,
	}, v.ctfdOverview)
	huma.Register(api, huma.Operation{
		OperationID:  "set-platform-connection",
		Method:       http.MethodPut,
		Path:         "/competitions/{competition}/platform",
		Summary:      "Set or replace the CTFd connection of a competition, after CTFd accepts the credential",
		MaxBodyBytes: maxCredentialsBytes,
		Errors:       append([]int{http.StatusServiceUnavailable}, teamErrors...),
	}, v.setCTFdSource)
	huma.Register(api, huma.Operation{
		OperationID: "delete-platform-connection",
		Method:      http.MethodDelete,
		Path:        "/competitions/{competition}/platform",
		Summary:     "Remove the CTFd connection of a competition",
		Errors:      teamErrors,
	}, v.deleteCTFdSource)
	huma.Register(api, huma.Operation{
		OperationID: "sync-platform",
		Method:      http.MethodPost,
		Path:        "/competitions/{competition}/platform/sync",
		Summary:     "Read the challenges from CTFd now, and respond when that has succeeded or failed",
		Errors:      append([]int{http.StatusConflict, http.StatusServiceUnavailable}, teamErrors...),
	}, v.syncCTFd)
	huma.Register(api, huma.Operation{
		OperationID: "choose-platform-account-member",
		Method:      http.MethodPut,
		Path:        "/competitions/{competition}/platform/accounts/{account}/member",
		Summary:     "Choose the member whose solves those of a CTFd account are, whatever their names",
		Errors:      teamErrors,
	}, v.chooseCTFdAccountMember)
	huma.Register(api, huma.Operation{
		OperationID: "reset-platform-account-member",
		Method:      http.MethodDelete,
		Path:        "/competitions/{competition}/platform/accounts/{account}/member",
		Summary:     "Give a CTFd account back to the member with its name",
		Errors:      teamErrors,
	}, v.resetCTFdAccountMember)
	huma.Register(api, huma.Operation{
		OperationID: "link-challenge-to-platform",
		Method:      http.MethodPut,
		Path:        "/challenges/{challenge}/platform-link",
		Summary:     "Let CTFd manage a challenge of the team in place of the one that a sync added",
		Description: "The challenge keeps its state and history and takes the rest from CTFd. " +
			"The challenge that the sync added is deleted, so nobody may have changed it.",
		Errors: append([]int{http.StatusConflict}, teamErrors...),
	}, v.linkChallengeToCTFd)
}

type platformAccountInput struct {
	CompetitionID string `path:"competition"`
	AccountID     string `path:"account" doc:"The id of an account in the overview"`
}

type choosePlatformAccountMemberInput struct {
	CompetitionID string `path:"competition"`
	AccountID     string `path:"account" doc:"The id of an account in the overview"`
	Body          struct {
		User string `json:"user" doc:"The user ID of a member of the team"`
	}
}

func (v v1) chooseCTFdAccountMember(ctx context.Context, input *choosePlatformAccountMemberInput) (*struct{}, error) {
	return nil, v.service.ChooseCTFdAccountMember(ctx, actorFrom(ctx), input.CompetitionID, input.AccountID, input.Body.User)
}

func (v v1) resetCTFdAccountMember(ctx context.Context, input *platformAccountInput) (*struct{}, error) {
	return nil, v.service.ResetCTFdAccountMember(ctx, actorFrom(ctx), input.CompetitionID, input.AccountID)
}

type linkChallengeToPlatformInput struct {
	ChallengeID string `path:"challenge"`
	Body        struct {
		CTFdID string `json:"external_id" minLength:"1" doc:"The external_id of the challenge that the sync added"`
	}
}

func (v v1) linkChallengeToCTFd(ctx context.Context, input *linkChallengeToPlatformInput) (*challengeOutput, error) {
	challenge, err := v.service.LinkChallengeToCTFd(ctx, actorFrom(ctx), input.ChallengeID, input.Body.CTFdID)
	if err != nil {
		return nil, err
	}
	return &challengeOutput{Body: challenge}, nil
}

func (v v1) ctfdOverview(ctx context.Context, input *competitionInput) (*platformOverviewOutput, error) {
	overview, err := v.service.CTFdOverview(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	return &platformOverviewOutput{Body: overview}, nil
}

func (v v1) setCTFdSource(ctx context.Context, input *setPlatformConnectionInput) (*platformConnectionOutput, error) {
	source, err := v.service.SetCTFdSource(ctx, actorFrom(ctx), input.CompetitionID, model.CTFdSourceInput{
		URL:             input.Body.URL,
		CredentialKind:  input.Body.CredentialKind,
		Credential:      input.Body.Credential,
		IntervalMinutes: input.Body.IntervalMinutes,
	})
	if err != nil {
		return nil, err
	}
	return &platformConnectionOutput{Body: source}, nil
}

func (v v1) deleteCTFdSource(ctx context.Context, input *competitionInput) (*struct{}, error) {
	return nil, v.service.DeleteCTFdSource(ctx, actorFrom(ctx), input.CompetitionID)
}

func (v v1) syncCTFd(ctx context.Context, input *competitionInput) (*platformSyncOutput, error) {
	synced, err := v.service.SyncCTFd(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	return &platformSyncOutput{Body: synced}, nil
}
