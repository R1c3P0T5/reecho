package httpapi

import (
	"net/http"
	"testing"
)

func TestSystemLogIsForAdministrators(t *testing.T) {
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
		if status, answer := s.call(t, reader.cookie, "GET /system/log", ""); status != reader.want {
			t.Errorf("%s got %d %s, want %d", reader.name, status, answer, reader.want)
		}
	}
}
