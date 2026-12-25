package httpapi

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type usersOutput struct {
	Body []model.UserSummary
}

type changeUserInput struct {
	UserID string `path:"user"`
	Body   struct {
		Password string `json:"password" doc:"Of the system administrator who makes the change"`
	}
}

type createResetLinkOutput struct {
	Body struct {
		Token     string    `json:"token"`
		ExpiresAt time.Time `json:"expires_at"`
	}
}

type lookUpResetLinkInput struct {
	Body struct {
		Token string `json:"token"`
	}
}

type lookUpResetLinkOutput struct {
	Body model.ResetLinkLookup
}

type resetPasswordInput struct {
	Body struct {
		Token    string `json:"token"`
		Password string `json:"password"`
	}
}

func (v v1) registerUserManagement(api huma.API, limitAttempts huma.Middlewares) {
	errors := []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusNotFound}
	huma.Register(api, huma.Operation{
		OperationID: "list-users",
		Method:      http.MethodGet,
		Path:        "/system/users",
		Summary:     "List the accounts, for system administrators",
		Errors:      errors,
	}, v.users)

	change := func(id, path, summary string) huma.Operation {
		return huma.Operation{
			OperationID:  id,
			Method:       http.MethodPost,
			Path:         "/system/users/{user}/" + path,
			Summary:      summary,
			Middlewares:  limitAttempts,
			MaxBodyBytes: maxCredentialsBytes,
			Errors:       append([]int{http.StatusNotFound, http.StatusConflict}, credentialsErrors...),
		}
	}
	huma.Register(api, change("create-reset-link", "reset-link",
		"Create a link to reset the password and show its token once"), v.createResetLink)
	huma.Register(api, change("disable-user", "disable", "Disable an account"), v.disableUser)
	huma.Register(api, change("enable-user", "enable", "Enable an account"), v.enableUser)
	huma.Register(api, change("add-administrator", "add-administrator",
		"Make an account a system administrator"), v.addAdministrator)
	huma.Register(api, change("remove-administrator", "remove-administrator",
		"Take the system administrator role from an account"), v.removeAdministrator)
	huma.Register(api, change("revoke-user-api-tokens", "revoke-api-tokens",
		"Revoke every API token of an account"), v.revokeUserAPITokens)

	anonymous := func(id, path, summary string) huma.Operation {
		return huma.Operation{
			OperationID:  id,
			Method:       http.MethodPost,
			Path:         "/password-resets/" + path,
			Summary:      summary,
			Security:     noLogin,
			Middlewares:  limitAttempts,
			MaxBodyBytes: maxCredentialsBytes,
			Errors:       append([]int{http.StatusNotFound}, credentialsErrors...),
		}
	}
	huma.Register(api, anonymous("look-up-reset-link", "lookup",
		"Get the account that a reset link leads to"), v.lookUpResetLink)
	huma.Register(api, anonymous("reset-password", "use", "Set a new password with a reset link"), v.resetPassword)
}

func (v v1) users(ctx context.Context, _ *struct{}) (*usersOutput, error) {
	users, err := v.service.Users(ctx, actorFrom(ctx))
	if err != nil {
		return nil, err
	}
	return &usersOutput{Body: users}, nil
}

func (v v1) createResetLink(ctx context.Context, input *changeUserInput) (*createResetLinkOutput, error) {
	token, expiresAt, err := v.service.CreateResetLink(ctx, actorFrom(ctx), input.UserID, input.Body.Password)
	if err != nil {
		return nil, err
	}
	var output createResetLinkOutput
	output.Body.Token, output.Body.ExpiresAt = token, expiresAt
	return &output, nil
}

func (v v1) disableUser(ctx context.Context, input *changeUserInput) (*struct{}, error) {
	return nil, v.service.DisableUser(ctx, actorFrom(ctx), input.UserID, input.Body.Password)
}

func (v v1) enableUser(ctx context.Context, input *changeUserInput) (*struct{}, error) {
	return nil, v.service.EnableUser(ctx, actorFrom(ctx), input.UserID, input.Body.Password)
}

func (v v1) addAdministrator(ctx context.Context, input *changeUserInput) (*struct{}, error) {
	return nil, v.service.AddAdministrator(ctx, actorFrom(ctx), input.UserID, input.Body.Password)
}

func (v v1) removeAdministrator(ctx context.Context, input *changeUserInput) (*struct{}, error) {
	return nil, v.service.RemoveAdministrator(ctx, actorFrom(ctx), input.UserID, input.Body.Password)
}

func (v v1) revokeUserAPITokens(ctx context.Context, input *changeUserInput) (*struct{}, error) {
	return nil, v.service.RevokeAPITokensOfUser(ctx, actorFrom(ctx), input.UserID, input.Body.Password)
}

func (v v1) lookUpResetLink(ctx context.Context, input *lookUpResetLinkInput) (*lookUpResetLinkOutput, error) {
	lookup, err := v.service.LookUpResetLink(ctx, input.Body.Token)
	if err != nil {
		return nil, err
	}
	return &lookUpResetLinkOutput{Body: lookup}, nil
}

func (v v1) resetPassword(ctx context.Context, input *resetPasswordInput) (*struct{}, error) {
	return nil, v.service.ResetPasswordByLink(ctx, actorFrom(ctx), input.Body.Token, input.Body.Password)
}
