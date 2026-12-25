package service

import (
	"strings"
	"testing"
)

func TestTrimTitle(t *testing.T) {
	t.Parallel()
	for title, valid := range map[string]bool{
		" 資安 Team ":             true,
		"👩\u200d💻":              true, // one emoji of two joined by U+200D
		strings.Repeat("隊", 64): true,
		strings.Repeat("隊", 65): false,
		"two\nlines":            false,
		"two\u2028lines":        false,
		"right\u202eleft":       false,
		"\u200b":                false,
		"\u3164":                false,
	} {
		if _, err := trimTitle(title); (err == nil) != valid {
			t.Errorf("%q got %v", title, err)
		}
	}
}
