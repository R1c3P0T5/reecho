package httpapi

import (
	"errors"
	"net/http"
	"runtime/debug"

	"github.com/go-chi/chi/v5/middleware"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

func recoverPanics(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		response := middleware.NewWrapResponseWriter(w, r.ProtoMajor)
		defer func() {
			cause := recover()
			if cause == nil {
				return
			}
			if err, ok := cause.(error); ok && errors.Is(err, http.ErrAbortHandler) {
				panic(cause)
			}
			log.Error("httpapi", "%s panicked, %v", log.Public(endpoint(r)), cause)
			debug.PrintStack()
			if response.Status() != 0 {
				panic(http.ErrAbortHandler)
			}
			writeError(response, newError(http.StatusInternalServerError, service.InternalErrorMessage))
		}()
		next.ServeHTTP(response, r)
	})
}
