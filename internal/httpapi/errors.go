package httpapi

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
)

type errorBody struct {
	status int
	Detail errorDetail `json:"error"`
}

type errorDetail struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func newError(status int, message string) *errorBody {
	code := strings.ReplaceAll(strings.ToLower(http.StatusText(status)), " ", "_")
	return &errorBody{status, errorDetail{code, message}}
}

func writeError(w http.ResponseWriter, body *errorBody) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(body.status)
	_ = json.NewEncoder(w).Encode(body)
}

// endpoint names the route pattern, because a path can hold a token.
func endpoint(r *http.Request) string {
	return r.Method + " " + chi.RouteContext(r.Context()).RoutePattern()
}
