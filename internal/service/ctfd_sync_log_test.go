package service

import (
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/log"
)

func TestKeptLineOfFailedSyncHasReason(t *testing.T) {
	team := newSyncedTeam(t)
	team.ctfd.Override(func(w http.ResponseWriter, _ *http.Request) bool {
		w.WriteHeader(http.StatusInternalServerError)
		return true
	})
	team.sync(t)
	if !slices.ContainsFunc(log.Recent(), func(l log.Line) bool {
		return strings.Contains(l.Message, "failed with server_error, …")
	}) {
		t.Errorf("no kept line names the reason: %v", log.Recent())
	}
}
