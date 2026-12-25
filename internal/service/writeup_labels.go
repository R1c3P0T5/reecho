package service

import (
	"regexp"
	"strings"
)

var (
	bracketed = regexp.MustCompile(`^\[((?:\\.|[^\[\]\\])+)\]`)
	// A definition ends its line or gives the address on the next one. A footnote goes on with its text.
	// It can stand in a quote or a list item, and is good for the whole document there too.
	labelDefinition = regexp.MustCompile(`^(?:[ \t]*(?:>|(?:[-*+]|\d{1,9}[.)])[ \t]))*[ \t]*\[(\^(?:\\.|[^\[\]\\])+|(?:\\.|[^\[\]\\])+)\]:`)
	linkDefinition  = regexp.MustCompile(`^[ \t]*(?:` + destination + linkTitle + `)?\r?$`)
)

// suffixLabels ends each label that the text defines, for a link or a footnote, with the suffix, so that texts
// joined into one document keep their own definitions.
func suffixLabels(text, suffix string) string {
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
	code := codeSpans(lines, prose)
	for _, i := range prose {
		lines[i] = suffixInLine(lines[i], code[i], defined, "-"+suffix)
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

func suffixInLine(line string, code []codeSpan, defined map[string]bool, suffix string) string {
	_, isDefinition := definedLabel(line)
	first := strings.IndexByte(line, '[')
	var suffixed strings.Builder
	copied := 0
	for i := 0; i < len(line); i++ {
		rest, next := skipCode(code, i)
		if code = rest; next > i {
			i = next - 1
			continue
		}
		switch line[i] {
		case '\\':
			i++
		case '[':
			found := bracketed.FindStringSubmatch(line[i:])
			if found == nil || !defined[foldLabel(found[1])] {
				continue
			}
			label, end := found[1], i+len(found[0])
			after := line[end:]
			var replacement string
			switch {
			case strings.HasPrefix(label, "^"), isDefinition && i == first, i > 0 && line[i-1] == ']':
				replacement = "[" + label + suffix + "]"
			case strings.HasPrefix(after, "[]"):
				replacement, end = found[0]+"["+label+suffix+"]", end+2
			case strings.HasPrefix(after, "["), strings.HasPrefix(after, "("):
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
