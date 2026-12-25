package log

import (
	"slices"
	"testing"
)

func TestRecentCountsRepeatedLine(t *testing.T) {
	Warn("test", "first")
	for range recentLines + 1 {
		Warn("test", "read %q failed", "a name")
	}
	lines := Recent()
	if !slices.ContainsFunc(lines, func(l Line) bool { return l.Message == "first" }) {
		t.Error("a flood pushed out the line before it")
	}
	if last := lines[len(lines)-1]; last.Count != recentLines+1 {
		t.Errorf("the repeated line counts %d", last.Count)
	}
}
