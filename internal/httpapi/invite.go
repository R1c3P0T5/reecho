package httpapi

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type createInviteInput struct {
	TeamID string `path:"team"`
	Body   struct {
		Name      string    `json:"name,omitempty" doc:"Kept in the event log of the team, which every member can read"`
		ExpiresAt time.Time `json:"expires_at"`
		Uses      int       `json:"uses"`
	}
}

type createdInvite struct {
	model.Invite
	Token string `json:"token"`
}

type createInviteOutput struct {
	Body createdInvite
}

type invitesOutput struct {
	Body []model.Invite
}

type inviteInput struct {
	InviteID string `path:"invite"`
}

type lookUpInviteInput struct {
	Body struct {
		Token string `json:"token"`
	}
}

type lookUpInviteOutput struct {
	Body model.InviteLookup
}

type acceptInviteInput struct {
	Body struct {
		Token    string `json:"token"`
		Name     string `json:"name,omitempty" doc:"Of the new account, required without a session, refused with one"`
		Password string `json:"password,omitempty" doc:"Of the new account, required without a session, refused with one"`
	}
}

type acceptInviteOutput struct {
	SetCookie *http.Cookie `header:"Set-Cookie"`
	Body      model.Account
}

func (v v1) registerInvites(api huma.API, limitAttempts huma.Middlewares) {
	huma.Register(api, huma.Operation{
		OperationID: "list-invites",
		Method:      http.MethodGet,
		Path:        "/teams/{team}/invites",
		Summary:     "List the usable invites of a team",
		Errors:      teamErrors,
	}, v.invites)
	huma.Register(api, huma.Operation{
		OperationID:   "create-invite",
		Method:        http.MethodPost,
		Path:          "/teams/{team}/invites",
		Summary:       "Create an invite and show its token once",
		DefaultStatus: http.StatusCreated,
		Errors:        teamErrors,
	}, v.createInvite)
	huma.Register(api, huma.Operation{
		OperationID: "delete-invite",
		Method:      http.MethodDelete,
		Path:        "/invites/{invite}",
		Summary:     "Delete an invite",
		Errors:      teamErrors,
	}, v.deleteInvite)
	huma.Register(api, huma.Operation{
		OperationID:  "look-up-invite",
		Method:       http.MethodPost,
		Path:         "/invites/lookup",
		Summary:      "Get the team that an invite leads to",
		Security:     noLogin,
		Middlewares:  limitAttempts,
		MaxBodyBytes: maxCredentialsBytes,
		Errors:       append([]int{http.StatusNotFound}, credentialsErrors...),
	}, v.lookUpInvite)
	huma.Register(api, huma.Operation{
		OperationID:  "accept-invite",
		Method:       http.MethodPost,
		Path:         "/invites/accept",
		Summary:      "Join a team, with a new account unless logged in",
		Security:     noLogin,
		Middlewares:  limitAttempts,
		MaxBodyBytes: maxCredentialsBytes,
		Errors:       append([]int{http.StatusNotFound, http.StatusConflict}, credentialsErrors...),
	}, v.acceptInvite)
}

func (v v1) invites(ctx context.Context, input *teamInput) (*invitesOutput, error) {
	invites, err := v.service.Invites(ctx, actorFrom(ctx), input.TeamID)
	if err != nil {
		return nil, err
	}
	return &invitesOutput{Body: invites}, nil
}

func (v v1) createInvite(ctx context.Context, input *createInviteInput) (*createInviteOutput, error) {
	invite, token, err := v.service.CreateInvite(ctx, actorFrom(ctx), model.Invite{
		TeamID:    input.TeamID,
		Name:      input.Body.Name,
		ExpiresAt: input.Body.ExpiresAt,
		UsesLeft:  input.Body.Uses,
	})
	if err != nil {
		return nil, err
	}
	return &createInviteOutput{Body: createdInvite{invite, token}}, nil
}

func (v v1) deleteInvite(ctx context.Context, input *inviteInput) (*struct{}, error) {
	return nil, v.service.DeleteInvite(ctx, actorFrom(ctx), input.InviteID)
}

func (v v1) lookUpInvite(ctx context.Context, input *lookUpInviteInput) (*lookUpInviteOutput, error) {
	lookup, err := v.service.LookUpInvite(ctx, input.Body.Token)
	if err != nil {
		return nil, err
	}
	return &lookUpInviteOutput{Body: lookup}, nil
}

func (v v1) acceptInvite(ctx context.Context, input *acceptInviteInput) (*acceptInviteOutput, error) {
	actor, body := actorFrom(ctx), input.Body
	// Without a new account the request counts on a session, which can have ended.
	if body.Name == "" && body.Password == "" {
		account, err := v.service.JoinTeam(ctx, actor, body.Token)
		if err != nil {
			return nil, err
		}
		return &acceptInviteOutput{Body: account}, nil
	}

	session, account, err := v.service.SignUp(ctx, actor, body.Token, body.Name, body.Password)
	if err != nil {
		return nil, err
	}
	cookie := v.newSessionCookie(session)
	return &acceptInviteOutput{SetCookie: &cookie, Body: account}, nil
}
