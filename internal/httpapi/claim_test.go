package httpapi

import (
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestClaimKeepsOrClearsFinding(t *testing.T) {
	t.Parallel()
	s := newTeamServer(t)
	route := s.ids.Replace("POST /challenges/{challenge}/claims")
	for _, step := range []struct {
		body string
		want *int64
	}{
		{`{"finding":1}`, new(int64(1))},
		{`{"minutes":60}`, new(int64(1))},
		{``, new(int64(1))},
		{`{"finding":null}`, nil},
	} {
		var claimed model.ClaimedWork
		s.must(t, s.member, route, step.body, &claimed)
		got := claimed.Claim.Finding
		if (got == nil) != (step.want == nil) || got != nil && *got != *step.want {
			t.Errorf("%q left finding %v, want %v", step.body, got, step.want)
		}
	}
}
