package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const maxCredentialsBytes = 16 * 1024

var credentialsErrors = []int{
	http.StatusBadRequest,
	http.StatusUnauthorized,
	http.StatusForbidden,
	http.StatusRequestTimeout,
	http.StatusRequestEntityTooLarge,
	http.StatusUnsupportedMediaType,
	http.StatusTooManyRequests,
	http.StatusServiceUnavailable,
}

type v1 struct {
	service        *service.Service
	insecureCookie bool
}

type userOutput struct {
	Body model.User
}

type logInInput struct {
	Body struct {
		Name     string `json:"name"`
		Password string `json:"password"`
	}
}

type logInOutput struct {
	SetCookie http.Cookie `header:"Set-Cookie"`
	Body      model.User
}

type logOutOutput struct {
	SetCookie http.Cookie `header:"Set-Cookie"`
}

type changePasswordInput struct {
	Body struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
}

func registerV1(router chi.Router, s *service.Service, insecureCookie bool) {
	config := huma.DefaultConfig("reecho", "1")
	config.Servers = []*huma.Server{{URL: "/api/v1"}}
	config.OpenAPIPath, config.DocsPath, config.SchemasPath = "", "", ""
	// The default hook adds $schema to every response.
	config.CreateHooks = nil
	config.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		"session": {Type: "apiKey", In: "cookie", Name: sessionCookieName(insecureCookie)},
	}
	config.Security = []map[string][]string{{"session": {}}}
	noLogin := []map[string][]string{}
	api := humachi.New(router, config)
	handlers := v1{s, insecureCookie}
	limitAttempts := huma.Middlewares{limitPasswordAttempts(api)}

	huma.Register(api, huma.Operation{
		OperationID:  "log-in",
		Method:       http.MethodPost,
		Path:         "/session",
		Summary:      "Log in",
		Security:     noLogin,
		Middlewares:  limitAttempts,
		MaxBodyBytes: maxCredentialsBytes,
		Errors:       credentialsErrors,
	}, handlers.logIn)
	huma.Register(api, huma.Operation{
		OperationID: "log-out",
		Method:      http.MethodDelete,
		Path:        "/session",
		Summary:     "Log out",
		Security:    noLogin,
		Errors:      []int{http.StatusForbidden},
	}, handlers.logOut)
	huma.Register(api, huma.Operation{
		OperationID: "get-me",
		Method:      http.MethodGet,
		Path:        "/me",
		Summary:     "Get the logged-in user",
		Errors:      []int{http.StatusUnauthorized},
	}, handlers.me)
	huma.Register(api, huma.Operation{
		OperationID:  "change-password",
		Method:       http.MethodPut,
		Path:         "/me/password",
		Summary:      "Change the password and end the other sessions",
		Middlewares:  limitAttempts,
		MaxBodyBytes: maxCredentialsBytes,
		Errors:       credentialsErrors,
	}, handlers.changePassword)

	router.Get("/openapi.json", serveDocument(api.OpenAPI()))
}

// huma's own route builds the document on the first request without a lock.
func serveDocument(document *huma.OpenAPI) http.HandlerFunc {
	encoded, err := json.Marshal(document)
	if err != nil {
		panic(err)
	}
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(encoded)
	}
}

func (v v1) logIn(ctx context.Context, input *logInInput) (*logInOutput, error) {
	session, user, err := v.service.LogIn(ctx, input.Body.Name, input.Body.Password)
	if err != nil {
		return nil, err
	}
	maxAge := int(time.Until(session.ExpiresAt).Seconds())
	return &logInOutput{SetCookie: v.sessionCookie(session.Token, maxAge), Body: user}, nil
}

func (v v1) logOut(ctx context.Context, _ *struct{}) (*logOutOutput, error) {
	if err := v.service.LogOut(ctx, actorFrom(ctx)); err != nil {
		return nil, err
	}
	return &logOutOutput{SetCookie: v.sessionCookie("", -1)}, nil
}

func (v v1) me(ctx context.Context, _ *struct{}) (*userOutput, error) {
	user, err := v.service.Me(actorFrom(ctx))
	if err != nil {
		return nil, err
	}
	return &userOutput{Body: user}, nil
}

func (v v1) changePassword(ctx context.Context, input *changePasswordInput) (*struct{}, error) {
	body := input.Body
	return nil, v.service.ChangePassword(ctx, actorFrom(ctx), body.CurrentPassword, body.NewPassword)
}

func (v v1) sessionCookie(value string, maxAge int) http.Cookie {
	return http.Cookie{ //nolint:gosec // Secure is off only with --insecure-cookie
		Name:     sessionCookieName(v.insecureCookie),
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   !v.insecureCookie,
		SameSite: http.SameSiteLaxMode,
	}
}

// Browsers accept the __Host- prefix only on a secure cookie.
func sessionCookieName(insecure bool) string {
	if insecure {
		return "reecho_session"
	}
	return "__Host-reecho_session"
}
