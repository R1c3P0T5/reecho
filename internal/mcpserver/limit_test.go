package mcpserver

import (
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

func TestOmittedDeadEndsListed(t *testing.T) {
	deadEnd := model.ReasonDeadEnd
	closed := func(count int) (findings []model.Finding) {
		for number := range count {
			findings = append(findings, model.Finding{
				Number: int64(number + 1), Title: "Does not work", Status: model.FindingClosed,
				Verdicts: []model.Verdict{{Status: model.FindingClosed, Reason: &deadEnd, Note: "Tried"}},
			})
		}
		return findings
	}
	open := func(count int) []model.Finding {
		findings := make([]model.Finding, count)
		for i := range findings {
			findings[i] = model.Finding{Number: int64(1000 + i), Title: "Leak", Status: model.FindingOpen}
		}
		return findings
	}
	for name, c := range map[string]struct {
		findings []model.Finding
		want     bool
	}{
		"dead ends omitted":      {closed(200), true},
		"other findings omitted": {append(closed(2), open(200)...), false},
	} {
		_, omitted := latestFindings(service.Actor{}, c.findings)
		if omitted == nil || (len(omitted.DeadEnds) > 0) != c.want {
			t.Errorf("%s: got %+v", name, omitted)
		}
	}
}

func TestAcceptedFlagBehindNewerFlagsShown(t *testing.T) {
	flags := make([]flag, 200)
	for i := range flags {
		flags[i] = flag{ID: "newer", Status: model.FlagRejected}
	}
	flags[1] = flag{ID: "accepted", Status: model.FlagAccepted}
	shown, omitted := latestFlags(flags)
	if shown[0].ID != "accepted" || omitted == nil || omitted.Count != len(flags)-len(shown)+1 {
		t.Errorf("got %d flags from %+v on, omitted %+v", len(shown), shown[0], omitted)
	}
}
