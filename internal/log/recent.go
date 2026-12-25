package log

import (
	"fmt"
	"slices"
	"strings"
	"sync"
	"time"
)

const recentLines = 100

// Line is a warning or a failure that is kept for the web app.
type Line struct {
	At      time.Time
	Failed  bool
	Tag     string
	Message string
	// Count is how often the line came in a row, the last time At.
	Count int
}

var recent struct {
	sync.Mutex
	lines []Line
}

// Recent gives the latest warnings and failures since the start, oldest first.
// Of their arguments they hold only numbers, durations and what Public marks.
func Recent() []Line {
	recent.Lock()
	defer recent.Unlock()
	return slices.Clone(recent.lines)
}

type public struct{ value any }

// Public marks an argument that a kept line may show: nothing of a team, no secret and no text from outside.
func Public(value any) any { return public{value} }

func (p public) Format(state fmt.State, verb rune) {
	_, _ = fmt.Fprintf(state, fmt.FormatString(state, verb), p.value)
}

type hidden struct{}

func (hidden) Format(state fmt.State, _ rune) { _, _ = state.Write([]byte("…")) }

func keep(m mark, tag, format string, args []any) {
	shown := make([]any, len(args))
	for i, arg := range args {
		switch arg.(type) {
		case public, bool, int, int64, uint, uint64, float64, time.Duration:
			shown[i] = arg
		default:
			shown[i] = hidden{}
		}
	}
	line := Line{
		At: time.Now(), Failed: m == failure, Tag: tag,
		Message: strings.Map(printable, fmt.Sprintf(format, shown...)),
		Count:   1,
	}

	recent.Lock()
	defer recent.Unlock()
	// A flood of one line must not push out the others.
	if n := len(recent.lines); n > 0 {
		last := &recent.lines[n-1]
		if last.Failed == line.Failed && last.Tag == line.Tag && last.Message == line.Message {
			last.At, last.Count = line.At, last.Count+1
			return
		}
	}
	recent.lines = append(recent.lines, line)
	if len(recent.lines) > recentLines {
		recent.lines = slices.Delete(recent.lines, 0, len(recent.lines)-recentLines)
	}
}
