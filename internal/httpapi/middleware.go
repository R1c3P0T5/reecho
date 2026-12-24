package httpapi

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/httprate"

	"github.com/R1c3P0T5/reecho/internal/service"
)

const attemptsPerMinute = 20

const contentSecurityPolicy = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; " +
	"img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"

type actorKey struct{}

// Only a reverse proxy on this machine may name the client.
var identifyClient = middleware.ClientIPFromXFF("127.0.0.0/8", "::1/128")

func refuseCrossOrigin(next http.Handler) http.Handler {
	protection := http.NewCrossOriginProtection()
	protection.SetDenyHandler(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		writeError(w, newError(http.StatusForbidden, "the request comes from another site"))
	}))
	return protection.Handler(next)
}

func authenticate(s *service.Service, cookieName string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			var token string
			if cookie, err := r.Cookie(cookieName); err == nil {
				token = cookie.Value
			}
			actor, err := s.Authenticate(r.Context(), token, clientAddress(r))
			if err != nil {
				writeError(w, errorResponse(r, fmt.Errorf("authenticate, %w", err)))
				return
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), actorKey{}, actor)))
		})
	}
}

// clientAddress falls back to the peer when a proxy on this machine names no client.
func clientAddress(r *http.Request) string {
	if address := middleware.GetClientIP(r.Context()); address != "" {
		return address
	}
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	return host
}

func actorFrom(ctx context.Context) service.Actor {
	actor, _ := ctx.Value(actorKey{}).(service.Actor)
	return actor
}

func limitAttemptsPerClient(api huma.API) func(huma.Context, func(huma.Context)) {
	limiter := httprate.NewRateLimiter(attemptsPerMinute, time.Minute)
	return func(ctx huma.Context, next func(huma.Context)) {
		r, w := humachi.Unwrap(ctx)
		client := httprate.CanonicalizeIP(middleware.GetClientIP(r.Context()))
		if limiter.OnLimit(w, r, client) {
			_ = huma.WriteErr(api, ctx, http.StatusTooManyRequests, "too many attempts, wait a minute")
			return
		}
		next(ctx)
	}
}
