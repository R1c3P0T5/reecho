package httpapi

import (
	"net/http"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/log"
)

func TestSystemStatusIsForAdministrators(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	for _, reader := range []struct {
		name   string
		cookie *http.Cookie
		want   int
	}{
		{"an administrator", s.admin, http.StatusOK},
		{"a captain", s.captain, http.StatusForbidden},
		{"nobody", nil, http.StatusUnauthorized},
	} {
		if status, answer := s.call(t, reader.cookie, "GET /system/status", ""); status != reader.want {
			t.Errorf("%s got %d %s, want %d", reader.name, status, answer, reader.want)
		}
	}
	response := send(t, s, request{method: "GET", path: "/api/v1/system/status", cookie: s.admin})
	if got := response.Header().Get("Cache-Control"); got != "no-store" {
		t.Errorf("Cache-Control is %q", got)
	}
}

// An error or a name among the arguments of a line can carry what a team wrote.
func TestSystemStatusHidesArgumentsOfLogLines(t *testing.T) {
	s := newTeamServer(t)
	log.Warn("test", "read %q of %d files failed, %v", "secret-name.txt", 3, http.ErrAbortHandler)
	status, answer := s.call(t, s.admin, "GET /system/status", "")
	if status != http.StatusOK || !strings.Contains(answer, "read … of 3 files failed, …") ||
		strings.Contains(answer, "secret-name") || strings.Contains(answer, http.ErrAbortHandler.Error()) {
		t.Errorf("got %d %s", status, answer)
	}
}
