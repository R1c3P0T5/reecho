package httpapi

import (
	"net/http"

	"github.com/go-chi/chi/v5"
)

func New() http.Handler {
	router := chi.NewRouter()
	router.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})
	return router
}
