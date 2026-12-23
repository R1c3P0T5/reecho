package log

import (
	"fmt"
	"os"
	"runtime"
	"strings"
	"sync"
	"time"
	"unicode"

	"golang.org/x/term"
)

const (
	reset  = "\x1b[0m"
	bold   = "\x1b[1m"
	red    = "\x1b[31m"
	green  = "\x1b[32m"
	yellow = "\x1b[33m"
	cyan   = "\x1b[36m"
	grey   = "\x1b[90m"
)

type mark struct {
	symbol string
	color  string
}

var (
	ok      = mark{"+", green}
	info    = mark{"*", cyan}
	warning = mark{"!", yellow}
	failure = mark{"-", red}
)

var useColor = sync.OnceValue(func() bool {
	return runtime.GOOS != "windows" && os.Getenv("NO_COLOR") == "" && term.IsTerminal(int(os.Stderr.Fd()))
})

// OK reports a step that succeeded. An empty tag marks a line about the whole run.
func OK(tag, format string, args ...any) { write(ok, tag, fmt.Sprintf(format, args...)) }

// Info reports what the run is doing.
func Info(tag, format string, args ...any) { write(info, tag, fmt.Sprintf(format, args...)) }

// Warn reports a degraded run that still works.
func Warn(tag, format string, args ...any) { write(warning, tag, fmt.Sprintf(format, args...)) }

// Error reports a failure.
func Error(tag, format string, args ...any) { write(failure, tag, fmt.Sprintf(format, args...)) }

func write(m mark, tag, message string) {
	_, _ = os.Stderr.WriteString(line(time.Now(), useColor(), m, tag, message))
}

func line(now time.Time, color bool, m mark, tag, message string) string {
	timestamp, symbol := now.Format("2006-01-02T15:04:05.000-07:00"), m.symbol
	if color {
		timestamp = grey + timestamp + reset
		symbol = bold + m.color + symbol + reset
	}
	if tag != "" {
		tag = "[" + tag + "] "
	}
	return timestamp + " [" + symbol + "] " + tag + strings.Map(printable, message) + "\n"
}

func printable(r rune) rune {
	if unicode.IsSpace(r) {
		return ' '
	}
	if unicode.IsControl(r) {
		return unicode.ReplacementChar
	}
	return r
}
