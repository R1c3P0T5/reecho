package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const internalErrorMessage = "the server failed to handle the request"

var serviceErrors = []struct {
	err    error
	status int
	code   string
}{
	{service.ErrUnauthenticated, http.StatusUnauthorized, "unauthenticated"},
	{service.ErrWrongCredentials, http.StatusUnauthorized, "wrong_credentials"},
	{service.ErrPasswordChangeRequired, http.StatusForbidden, "password_change_required"},
	{service.ErrForbidden, http.StatusForbidden, "action_not_allowed"},
	{service.ErrNotFound, http.StatusNotFound, "not_found"},
	{service.ErrLastCaptain, http.StatusConflict, "last_captain"},
	{service.ErrInvalidInviteLimits, http.StatusUnprocessableEntity, "invalid_invite_limits"},
	{service.ErrUnusableInvite, http.StatusNotFound, "unusable_invite"},
	{service.ErrAlreadyMember, http.StatusConflict, "already_member"},
	{service.ErrNameTaken, http.StatusConflict, "name_taken"},
	{service.ErrLoggedIn, http.StatusConflict, "already_logged_in"},
	{service.ErrTooManyStreams, http.StatusTooManyRequests, "too_many_streams"},
	{service.ErrInvalidName, http.StatusUnprocessableEntity, "invalid_name"},
	{service.ErrInvalidHandle, http.StatusUnprocessableEntity, "invalid_handle"},
	{service.ErrHandleTaken, http.StatusConflict, "handle_taken"},
	{service.ErrInvalidTitle, http.StatusUnprocessableEntity, "invalid_title"},
	{service.ErrInvalidChallengeName, http.StatusUnprocessableEntity, "invalid_challenge_name"},
	{service.ErrInvalidCategory, http.StatusUnprocessableEntity, "invalid_category"},
	{service.ErrInvalidConnection, http.StatusUnprocessableEntity, "invalid_connection"},
	{service.ErrInvalidDescription, http.StatusUnprocessableEntity, "invalid_description"},
	{service.ErrInvalidPoints, http.StatusUnprocessableEntity, "invalid_points"},
	{service.ErrVersionConflict, http.StatusConflict, "version_conflict"},
	{service.ErrInvalidStateNote, http.StatusUnprocessableEntity, "invalid_state_note"},
	{service.ErrStateNoteRequired, http.StatusUnprocessableEntity, "state_note_required"},
	{service.ErrNotAMember, http.StatusUnprocessableEntity, "not_a_member"},
	{service.ErrStateChanged, http.StatusConflict, "state_changed"},
	{service.ErrInvalidClaimNote, http.StatusUnprocessableEntity, "invalid_claim_note"},
	{service.ErrInvalidClaimMinutes, http.StatusUnprocessableEntity, "invalid_claim_minutes"},
	{service.ErrInvalidClaimResult, http.StatusUnprocessableEntity, "invalid_claim_result"},
	{service.ErrClaimEnded, http.StatusConflict, "claim_ended"},
	{service.ErrChallengeFinished, http.StatusConflict, "challenge_finished"},
	{service.ErrInvalidFindingTitle, http.StatusUnprocessableEntity, "invalid_finding_title"},
	{service.ErrInvalidFindingBody, http.StatusUnprocessableEntity, "invalid_finding_body"},
	{service.ErrTooManyFindings, http.StatusConflict, "too_many_findings"},
	{service.ErrInvalidBasedOn, http.StatusUnprocessableEntity, "invalid_based_on"},
	{service.ErrFindingNotOpen, http.StatusConflict, "finding_not_open"},
	{service.ErrInvalidVerdict, http.StatusUnprocessableEntity, "invalid_verdict"},
	{service.ErrInvalidDuplicate, http.StatusUnprocessableEntity, "invalid_duplicate"},
	{service.ErrVerdictNoteRequired, http.StatusUnprocessableEntity, "verdict_note_required"},
	{service.ErrInvalidVerdictNote, http.StatusUnprocessableEntity, "invalid_verdict_note"},
	{service.ErrUndoNotAllowed, http.StatusConflict, "undo_not_allowed"},
	{service.ErrInvalidComment, http.StatusUnprocessableEntity, "invalid_comment"},
	{service.ErrTooManyComments, http.StatusConflict, "too_many_comments"},
	{service.ErrFindingNotFound, http.StatusUnprocessableEntity, "finding_not_found"},
	{service.ErrAgentLimitReached, http.StatusConflict, "agent_limit_reached"},
	{service.ErrInvalidAgentExpiry, http.StatusUnprocessableEntity, "invalid_agent_expiry"},
	{service.ErrCompetitionNotFound, http.StatusUnprocessableEntity, "competition_not_found"},
	{service.ErrIdempotencyKeyReused, http.StatusConflict, "idempotency_key_reused"},
	{service.ErrInvalidTimes, http.StatusUnprocessableEntity, "invalid_times"},
	{service.ErrInvalidFormat, http.StatusUnprocessableEntity, "invalid_format"},
	{service.ErrInvalidWebsite, http.StatusUnprocessableEntity, "invalid_website"},
	{service.ErrInvalidCTFtimeURL, http.StatusUnprocessableEntity, "invalid_ctftime_url"},
	{service.ErrInvalidWeight, http.StatusUnprocessableEntity, "invalid_weight"},
	{service.ErrInvalidFlagFormat, http.StatusUnprocessableEntity, "invalid_flag_format"},
	{service.ErrInvalidTeamSize, http.StatusUnprocessableEntity, "invalid_team_size"},
	{service.ErrInvalidLinks, http.StatusUnprocessableEntity, "invalid_links"},
	{service.ErrWrongPassword, http.StatusForbidden, "wrong_password"},
	{service.ErrInvalidPassword, http.StatusUnprocessableEntity, "invalid_password"},
	{service.ErrPasswordReused, http.StatusUnprocessableEntity, "password_reused"},
	{service.ErrBusy, http.StatusServiceUnavailable, "busy"},
}

// huma answers 500 with this message when the body breaks off or is malformed.
const bodyReadFailure = "cannot read request body"

var requestBodyMessages = map[int]string{
	http.StatusRequestEntityTooLarge: "the request body is too large",
	http.StatusUnsupportedMediaType:  "the request body must be JSON",
}

type errorBody struct {
	status int
	Detail errorDetail `json:"error"`
}

type errorDetail struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func (e *errorBody) Error() string  { return e.Detail.Message }
func (e *errorBody) GetStatus() int { return e.status }

// huma lists the submitted values in causes, so only the message is kept.
func init() {
	huma.NewError = func(status int, message string, _ ...error) huma.StatusError {
		return newError(status, message)
	}
	huma.NewErrorWithContext = func(ctx huma.Context, status int, message string, causes ...error) huma.StatusError {
		if message == bodyReadFailure {
			return newError(http.StatusBadRequest, "the request body is incomplete or malformed")
		}
		if status == http.StatusInternalServerError {
			r, _ := humachi.Unwrap(ctx)
			return errorResponse(r, errors.Join(causes...))
		}
		if replacement, ok := requestBodyMessages[status]; ok {
			message = replacement
		}
		return newError(status, message)
	}
}

// errorResponse keeps the text of an unknown error out of the response, because it can hold private data.
func errorResponse(r *http.Request, err error) *errorBody {
	for _, known := range serviceErrors {
		if errors.Is(err, known.err) {
			return &errorBody{known.status, errorDetail{known.code, known.err.Error()}}
		}
	}
	if !errors.Is(err, context.Canceled) {
		log.Error("httpapi", "%s failed, %v", endpoint(r), err)
	}
	return newError(http.StatusInternalServerError, internalErrorMessage)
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
