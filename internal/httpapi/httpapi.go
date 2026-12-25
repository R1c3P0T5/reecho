package httpapi

import (
	"context"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/mcpserver"
	"github.com/R1c3P0T5/reecho/internal/service"
	"github.com/R1c3P0T5/reecho/web"
)

// New returns a handler whose streams end with stopping, because a graceful stop waits for every response.
func New(stopping context.Context, s *service.Service, insecureCookie bool) http.Handler {
	router := chi.NewRouter()
	router.Use(
		middleware.SetHeader("Content-Security-Policy", contentSecurityPolicy),
		middleware.SetHeader("X-Content-Type-Options", "nosniff"),
		recoverPanics,
		refuseCrossOrigin,
	)
	mountWeb(router, web.Files())
	router.Get("/healthz", health(s))
	router.With(identifyClient, identifyOrigin, authenticateAPIToken(s)).Handle("/mcp", mcpserver.New(s, actorFrom, originFrom))
	// A client looks for the login of an MCP server here, and the web page would mislead it.
	router.HandleFunc("/mcp/*", notFound)
	router.HandleFunc("/.well-known/*", notFound)
	router.Route("/api", func(api chi.Router) {
		api.NotFound(notFound)
		api.MethodNotAllowed(methodNotAllowed(router))
		api.With(identifyClient, authenticate(s, sessionCookieName(insecureCookie))).Route("/v1", func(v1 chi.Router) {
			registerV1(stopping, v1, s, insecureCookie)
		})
	})
	return router
}

func health(s *service.Service) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := s.Health(r.Context()); err != nil {
			if !errors.Is(err, context.Canceled) {
				log.Error("httpapi", "health check failed, %v", err)
			}
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func notFound(w http.ResponseWriter, _ *http.Request) {
	writeError(w, newError(http.StatusNotFound, "there is nothing at this URL"))
}

// chi sets the Allow header only in its default handler.
func methodNotAllowed(routes chi.Routes) http.HandlerFunc {
	methods := []string{http.MethodGet, http.MethodPost, http.MethodPut, http.MethodPatch, http.MethodDelete}
	return func(w http.ResponseWriter, r *http.Request) {
		for _, method := range methods {
			if routes.Match(chi.NewRouteContext(), method, r.URL.Path) {
				w.Header().Add("Allow", method)
			}
		}
		writeError(w, newError(http.StatusMethodNotAllowed, "this URL does not accept the method"))
	}
}
