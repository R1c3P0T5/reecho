package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type setCTFdSourceInput struct {
	CompetitionID string `path:"competition"`
	Body          struct {
		URL             string                   `json:"url" doc:"Address of the CTFd front page"`
		CredentialKind  model.CTFdCredentialKind `json:"credential_kind" enum:"token,session"`
		Credential      string                   `json:"credential" doc:"The access token, or the value of the session cookie of a logged-in browser. Stored encrypted and never returned"`
		IntervalMinutes int                      `json:"interval_minutes,omitempty" minimum:"1" maximum:"60" default:"5" doc:"Minutes between two syncs while the competition runs"`
	}
}

type ctfdSourceOutput struct {
	Body model.CTFdSource
}

type ctfdOverviewOutput struct {
	Body model.CTFdOverview
}

type ctfdSyncOutput struct {
	Body model.CTFdSync
}

func (v v1) registerCTFd(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-ctfd-overview",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/ctfd",
		Summary:     "Get the CTFd connection of a competition, and whether the server can store one",
		Errors:      teamErrors,
	}, v.ctfdOverview)
	huma.Register(api, huma.Operation{
		OperationID:  "set-ctfd-source",
		Method:       http.MethodPut,
		Path:         "/competitions/{competition}/ctfd",
		Summary:      "Set or replace the CTFd connection of a competition, after CTFd accepts the credential",
		MaxBodyBytes: maxCredentialsBytes,
		Errors:       append([]int{http.StatusServiceUnavailable}, teamErrors...),
	}, v.setCTFdSource)
	huma.Register(api, huma.Operation{
		OperationID: "delete-ctfd-source",
		Method:      http.MethodDelete,
		Path:        "/competitions/{competition}/ctfd",
		Summary:     "Remove the CTFd connection of a competition",
		Errors:      teamErrors,
	}, v.deleteCTFdSource)
	huma.Register(api, huma.Operation{
		OperationID: "sync-ctfd",
		Method:      http.MethodPost,
		Path:        "/competitions/{competition}/ctfd/sync",
		Summary:     "Read the challenges from CTFd now, and respond when that has succeeded or failed",
		Errors:      append([]int{http.StatusConflict, http.StatusServiceUnavailable}, teamErrors...),
	}, v.syncCTFd)
	huma.Register(api, huma.Operation{
		OperationID: "choose-ctfd-account-member",
		Method:      http.MethodPut,
		Path:        "/competitions/{competition}/ctfd/accounts/{account}/member",
		Summary:     "Choose the member whose solves those of a CTFd account are, whatever their names",
		Errors:      teamErrors,
	}, v.chooseCTFdAccountMember)
	huma.Register(api, huma.Operation{
		OperationID: "reset-ctfd-account-member",
		Method:      http.MethodDelete,
		Path:        "/competitions/{competition}/ctfd/accounts/{account}/member",
		Summary:     "Give a CTFd account back to the member with its name",
		Errors:      teamErrors,
	}, v.resetCTFdAccountMember)
	huma.Register(api, huma.Operation{
		OperationID: "link-challenge-to-ctfd",
		Method:      http.MethodPut,
		Path:        "/challenges/{challenge}/ctfd-link",
		Summary:     "Let CTFd manage a challenge of the team in place of the one that a sync added",
		Description: "The challenge keeps its state and history and takes the rest from CTFd. " +
			"The challenge that the sync added is deleted, so nobody may have changed it.",
		Errors: append([]int{http.StatusConflict}, teamErrors...),
	}, v.linkChallengeToCTFd)
}

type ctfdAccountInput struct {
	CompetitionID string `path:"competition"`
	AccountID     string `path:"account" doc:"The id of an account in the overview"`
}

type chooseCTFdAccountMemberInput struct {
	CompetitionID string `path:"competition"`
	AccountID     string `path:"account" doc:"The id of an account in the overview"`
	Body          struct {
		User string `json:"user" doc:"The user ID of a member of the team"`
	}
}

func (v v1) chooseCTFdAccountMember(ctx context.Context, input *chooseCTFdAccountMemberInput) (*struct{}, error) {
	return nil, v.service.ChooseCTFdAccountMember(ctx, actorFrom(ctx), input.CompetitionID, input.AccountID, input.Body.User)
}

func (v v1) resetCTFdAccountMember(ctx context.Context, input *ctfdAccountInput) (*struct{}, error) {
	return nil, v.service.ResetCTFdAccountMember(ctx, actorFrom(ctx), input.CompetitionID, input.AccountID)
}

type linkChallengeToCTFdInput struct {
	ChallengeID string `path:"challenge"`
	Body        struct {
		CTFdID string `json:"ctfd_id" minLength:"1" doc:"The ctfd_id of the challenge that the sync added"`
	}
}

func (v v1) linkChallengeToCTFd(ctx context.Context, input *linkChallengeToCTFdInput) (*challengeOutput, error) {
	challenge, err := v.service.LinkChallengeToCTFd(ctx, actorFrom(ctx), input.ChallengeID, input.Body.CTFdID)
	if err != nil {
		return nil, err
	}
	return &challengeOutput{Body: challenge}, nil
}

func (v v1) ctfdOverview(ctx context.Context, input *competitionInput) (*ctfdOverviewOutput, error) {
	overview, err := v.service.CTFdOverview(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	return &ctfdOverviewOutput{Body: overview}, nil
}

func (v v1) setCTFdSource(ctx context.Context, input *setCTFdSourceInput) (*ctfdSourceOutput, error) {
	source, err := v.service.SetCTFdSource(ctx, actorFrom(ctx), input.CompetitionID, model.CTFdSourceInput{
		URL:             input.Body.URL,
		CredentialKind:  input.Body.CredentialKind,
		Credential:      input.Body.Credential,
		IntervalMinutes: input.Body.IntervalMinutes,
	})
	if err != nil {
		return nil, err
	}
	return &ctfdSourceOutput{Body: source}, nil
}

func (v v1) deleteCTFdSource(ctx context.Context, input *competitionInput) (*struct{}, error) {
	return nil, v.service.DeleteCTFdSource(ctx, actorFrom(ctx), input.CompetitionID)
}

func (v v1) syncCTFd(ctx context.Context, input *competitionInput) (*ctfdSyncOutput, error) {
	synced, err := v.service.SyncCTFd(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	return &ctfdSyncOutput{Body: synced}, nil
}
