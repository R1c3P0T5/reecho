package service

import (
	"fmt"
	"regexp"
	"strings"
)

var (
	bracketed = regexp.MustCompile(`^\[((?:\\.|[^\[\]\\])+)\]`)
	// A definition ends its line or gives the address on the next one. A footnote goes on with its text.
	labelDefinition = regexp.MustCompile(`^ {0,3}\[(\^(?:\\.|[^\[\]\\])+|(?:\\.|[^\[\]\\])+)\]:`)
	linkDefinition  = regexp.MustCompile(`^[ \t]*(?:` + destination + linkTitle + `)?\r?$`)
)

// suffixLabels ends each label that the text defines, for a link or a footnote, with the number, so that texts
// joined into one document keep their own definitions.
func suffixLabels(text string, number int) string {
	lines := strings.Split(text, "\n")
	prose, _ := scanMarkdown(lines)
	defined := map[string]bool{}
	for _, i := range prose {
		if label, ok := definedLabel(lines[i]); ok {
			defined[foldLabel(label)] = true
		}
	}
	if len(defined) == 0 {
		return text
	}
	for _, i := range prose {
		lines[i] = suffixInLine(lines[i], defined, fmt.Sprintf("-%d", number))
	}
	return strings.Join(lines, "\n")
}

func definedLabel(line string) (string, bool) {
	found := labelDefinition.FindStringSubmatch(line)
	if found == nil || !strings.HasPrefix(found[1], "^") && !linkDefinition.MatchString(line[len(found[0]):]) {
		return "", false
	}
	return found[1], true
}

// foldLabel is the same for labels that Markdown takes as one.
func foldLabel(label string) string { return foldName(strings.Join(strings.Fields(label), " ")) }

func suffixInLine(line string, defined map[string]bool, suffix string) string {
	_, isDefinition := definedLabel(line)
	indent := len(line) - len(strings.TrimLeft(line, " "))
	var suffixed strings.Builder
	copied := 0
	for i := 0; i < len(line); i++ {
		switch line[i] {
		case '\\':
			i++
		case '`':
			i = endOfCodeSpan(line, i) - 1
		case '[':
			found := bracketed.FindStringSubmatch(line[i:])
			if found == nil || !defined[foldLabel(found[1])] {
				continue
			}
			label, end := found[1], i+len(found[0])
			next := line[end:]
			var replacement string
			switch {
			case strings.HasPrefix(label, "^"), isDefinition && i == indent, i > 0 && line[i-1] == ']':
				replacement = "[" + label + suffix + "]"
			case strings.HasPrefix(next, "[]"):
				replacement, end = found[0]+"["+label+suffix+"]", end+2
			case strings.HasPrefix(next, "["), strings.HasPrefix(next, "("):
				// The text of a link whose address or label follows.
				continue
			default:
				// The label is what the page shows, so it stays as the text of the link.
				replacement = found[0] + "[" + label + suffix + "]"
			}
			suffixed.WriteString(line[copied:i])
			suffixed.WriteString(replacement)
			copied, i = end, end-1
		}
	}
	suffixed.WriteString(line[copied:])
	return suffixed.String()
}
