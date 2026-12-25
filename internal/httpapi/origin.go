package httpapi

import (
	"context"
	"net/http"
)

type originKey struct{}

// identifyOrigin reads headers that any client can set. Only the answer to the same request may use the origin.
func identifyOrigin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), originKey{}, requestScheme(r)+"://"+r.Host)))
	})
}

// requestScheme takes a proxy that names no scheme for one with TLS, so that no transfer code goes out in plain text.
func requestScheme(r *http.Request) string {
	switch scheme := r.Header.Get("X-Forwarded-Proto"); {
	case scheme == "http" || scheme == "https":
		return scheme
	case r.Header.Get("X-Forwarded-For") != "":
		return "https"
	}
	return "http"
}

func originFrom(ctx context.Context) string {
	origin, _ := ctx.Value(originKey{}).(string)
	return origin
}
