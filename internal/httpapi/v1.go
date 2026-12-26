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

var noLogin = []map[string][]string{}

type v1 struct {
	service        *service.Service
	insecureCookie bool
	stopping       context.Context
}

type accountOutput struct {
	Body model.Account
}

type logInInput struct {
	Body struct {
		Name     string `json:"name"`
		Password string `json:"password"`
	}
}

type logInOutput struct {
	SetCookie http.Cookie `header:"Set-Cookie"`
	Body      model.Account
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

type changeNameInput struct {
	Body struct {
		Name            string `json:"name"`
		CurrentPassword string `json:"current_password"`
	}
}

type changeSpecialtiesInput struct {
	Body struct {
		Specialties []model.Specialty `json:"specialties" nullable:"false" doc:"At most 5 keys, each once"`
	}
}

type changeProfileInput struct {
	Body struct {
		Website     string            `json:"website" doc:"An http or https URL, or empty"`
		Specialties []model.Specialty `json:"specialties" nullable:"false" doc:"At most 5 keys, each once"`
	}
}

func registerV1(stopping context.Context, router chi.Router, s *service.Service, insecureCookie bool) {
	config := huma.DefaultConfig("reecho", "1")
	config.Servers = []*huma.Server{{URL: "/api/v1"}}
	config.OpenAPIPath, config.DocsPath, config.SchemasPath = "", "", ""
	// The default hook adds $schema to every response.
	config.CreateHooks = nil
	config.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		"session": {Type: "apiKey", In: "cookie", Name: sessionCookieName(insecureCookie)},
		"token":   {Type: "http", Scheme: "bearer"},
	}
	config.Security = []map[string][]string{{"session": {}}, {"token": {}}}
	api := humachi.New(router, config)
	handlers := v1{s, insecureCookie, stopping}
	limitAttempts := huma.Middlewares{limitAttemptsPerClient(api)}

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
		Summary:     "Get the logged-in user and their teams",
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
	huma.Register(api, huma.Operation{
		OperationID:  "change-name",
		Method:       http.MethodPut,
		Path:         "/me/name",
		Summary:      "Change the name of the logged-in user, which is also the login name",
		Middlewares:  limitAttempts,
		MaxBodyBytes: maxCredentialsBytes,
		Errors:       append([]int{http.StatusConflict}, credentialsErrors...),
	}, handlers.changeName)

	huma.Register(api, huma.Operation{
		OperationID: "change-specialties",
		Method:      http.MethodPut,
		Path:        "/me/specialties",
		Summary:     "Set what the logged-in user is good at",
		Errors:      []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusUnprocessableEntity},
	}, handlers.changeSpecialties)

	huma.Register(api, huma.Operation{
		OperationID: "change-profile",
		Method:      http.MethodPut,
		Path:        "/me/profile",
		Summary:     "Set the website of the logged-in user and what they are good at",
		Errors:      []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusUnprocessableEntity},
	}, handlers.changeProfile)

	handlers.registerSessions(api)
	handlers.registerTeams(api)
	handlers.registerMembers(api)
	handlers.registerInvites(api, limitAttempts)
	handlers.registerAPITokens(api)
	handlers.registerCompetitions(api)
	handlers.registerCTFd(api)
	handlers.registerChallenges(api)
	handlers.registerChallengePictures(api)
	handlers.registerClaims(api)
	handlers.registerFindings(api)
	handlers.registerComments(api)
	handlers.registerFlags(api)
	handlers.registerAttachments(api)
	handlers.registerCodeTransfers(api)
	handlers.registerWriteups(api)
	handlers.registerWriteupAuthors(api)
	handlers.registerWriteupCompletions(api)
	handlers.registerAnnouncements(api)
	handlers.registerChallengeVersions(api)
	handlers.registerEvents(api)
	handlers.registerClaimHistory(api)
	handlers.registerChanges(api)
	handlers.registerSystemLog(api)
	handlers.registerSystemStatus(api)
	handlers.registerUserManagement(api, limitAttempts)
	handlers.registerNotifications(api)
	handlers.registerStream(api)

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
	session, account, err := v.service.LogIn(ctx, actorFrom(ctx), input.Body.Name, input.Body.Password)
	if err != nil {
		return nil, err
	}
	return &logInOutput{SetCookie: v.newSessionCookie(session), Body: account}, nil
}

func (v v1) logOut(ctx context.Context, _ *struct{}) (*logOutOutput, error) {
	if err := v.service.LogOut(ctx, actorFrom(ctx)); err != nil {
		return nil, err
	}
	return &logOutOutput{SetCookie: v.sessionCookie("", -1)}, nil
}

func (v v1) me(ctx context.Context, _ *struct{}) (*accountOutput, error) {
	account, err := v.service.Me(ctx, actorFrom(ctx))
	if err != nil {
		return nil, err
	}
	return &accountOutput{Body: account}, nil
}

func (v v1) changePassword(ctx context.Context, input *changePasswordInput) (*struct{}, error) {
	body := input.Body
	return nil, v.service.ChangePassword(ctx, actorFrom(ctx), body.CurrentPassword, body.NewPassword)
}

func (v v1) changeName(ctx context.Context, input *changeNameInput) (*accountOutput, error) {
	account, err := v.service.ChangeName(ctx, actorFrom(ctx), input.Body.Name, input.Body.CurrentPassword)
	if err != nil {
		return nil, err
	}
	return &accountOutput{Body: account}, nil
}

func (v v1) changeSpecialties(ctx context.Context, input *changeSpecialtiesInput) (*accountOutput, error) {
	account, err := v.service.ChangeSpecialties(ctx, actorFrom(ctx), input.Body.Specialties)
	if err != nil {
		return nil, err
	}
	return &accountOutput{Body: account}, nil
}

func (v v1) changeProfile(ctx context.Context, input *changeProfileInput) (*accountOutput, error) {
	body := input.Body
	account, err := v.service.ChangeProfile(ctx, actorFrom(ctx),
		model.Profile{Website: body.Website, Specialties: body.Specialties})
	if err != nil {
		return nil, err
	}
	return &accountOutput{Body: account}, nil
}

func (v v1) newSessionCookie(session service.Session) http.Cookie {
	return v.sessionCookie(session.Token, int(time.Until(session.ExpiresAt).Seconds()))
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
