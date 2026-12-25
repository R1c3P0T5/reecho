package service

import (
	"html"
	"net/url"
	"regexp"
	"strings"
)

// Spaces in a link or definition can hold one line break, and the marks of a quote after it.
const (
	space     = `[ \t]*(?:\r?\n[ \t>]*)?`
	linkTitle = `(?:(?:[ \t]+(?:\r?\n[ \t>]*)?|\r?\n[ \t>]*)(?:"[^"]*"|'[^']*'|\([^()]*\)))?`
)

const destination = `(<(?:\\.|[^<>\\])*>|(?:\\.|[^\s()<\\]|\((?:\\.|[^\s()\\])*\))(?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))*)`

var (
	pictureAddress = regexp.MustCompile(
		`^!\[(?:\\.|[^\[\]\\]|\[(?:\\.|[^\[\]\\])*\])*\]\(` + space + destination + linkTitle + space + `\)`)
	// A definition can stand in lists and quotes.
	definitionAddress = regexp.MustCompile(`(?m)\A(?:[ \t]*(?:>|(?:[-*+]|[0-9]{1,9}[.)])[ \t]))*[ \t]*` +
		`\[(?:\\.|[^\[\]\\])+\]:` + space + destination + linkTitle + `[ \t]*\r?$`)
	escapedCharacter = regexp.MustCompile("\\\\([!-/:-@\\[-`{-~])")
)

// replacePictureAddresses passes the address of each picture and each link definition outside code to replace,
// and writes what it returns in its place.
func replacePictureAddresses(text string, replace func(address string) (string, bool)) string {
	lines := strings.Split(text, "\n")
	eachParagraph(lines, func(first, end int, paragraph string, code []codeSpan) {
		copy(lines[first:end], strings.Split(replaceInParagraph(paragraph, code, replace), "\n"))
	})
	return strings.Join(lines, "\n")
}

// eachParagraph passes each run of lines outside code blocks that no blank line parts, joined, where it stands,
// and its code spans.
func eachParagraph(lines []string, visit func(first, end int, paragraph string, code []codeSpan)) {
	prose, _ := scanMarkdown(lines)
	spans := codeSpans(lines, prose)
	isBlank := func(line string) bool { return strings.Trim(line, " \t>\r") == "" }
	for n := 0; n < len(prose); {
		first := prose[n]
		end := first + 1
		for n++; n < len(prose) && prose[n] == end && !isBlank(lines[end-1]) && !isBlank(lines[end]); n++ {
			end++
		}
		visit(first, end, strings.Join(lines[first:end], "\n"), spansOfParagraph(lines[first:end], spans[first:end]))
	}
}

// spansOfParagraph moves the spans of each line to where the line stands in the joined paragraph.
func spansOfParagraph(lines []string, spans [][]codeSpan) (moved []codeSpan) {
	offset := 0
	for i, line := range lines {
		for _, span := range spans[i] {
			moved = append(moved, codeSpan{offset + span.start, offset + span.end})
		}
		offset += len(line) + 1
	}
	return moved
}

func replaceInParagraph(paragraph string, code []codeSpan, replace func(string) (string, bool)) string {
	var replaced strings.Builder
	copied := 0
	substitute := func(start, end int) {
		if address, ok := replace(addressOf(paragraph[start:end])); ok {
			replaced.WriteString(paragraph[copied:start])
			replaced.WriteString(address)
			copied = end
		}
	}
	eachDestination(paragraph, code, '!', pictureAddress, substitute)
	replaced.WriteString(paragraph[copied:])
	return replaced.String()
}

// eachDestination passes where each address stands, in order: that of a link definition, and those that pattern finds
// after the byte opening, outside code spans.
func eachDestination(
	paragraph string, code []codeSpan, opening byte, pattern *regexp.Regexp, visit func(start, end int),
) {
	for i := 0; i < len(paragraph); i++ {
		if i == 0 || paragraph[i-1] == '\n' {
			if found := definitionAddress.FindStringSubmatchIndex(paragraph[i:]); found != nil {
				visit(i+found[2], i+found[3])
				i += found[1] - 1
				continue
			}
		}
		rest, next := skipCode(code, i)
		if code = rest; next > i {
			i = next - 1
			continue
		}
		switch paragraph[i] {
		case '\\':
			i++
		case opening:
			if found := pattern.FindStringSubmatchIndex(paragraph[i:]); found != nil {
				visit(i+found[2], i+found[3])
				i += found[1] - 1
			}
		}
	}
}

// linkAddress is what follows the text of a link or picture.
var linkAddress = regexp.MustCompile(`^\]\(` + space + destination + linkTitle + space + `\)`)

// namesFile tells whether a link or picture of the Markdown leads to the file of the team with the name.
func namesFile(text, name string) (named bool) {
	files := map[string]bool{name: true}
	eachParagraph(strings.Split(text, "\n"), func(_, _ int, paragraph string, code []codeSpan) {
		eachDestination(paragraph, code, ']', linkAddress, func(start, end int) {
			_, ok := namedPicture(files, addressOf(paragraph[start:end]))
			named = named || ok
		})
	})
	return named
}

// addressOf reads a destination as the page does.
func addressOf(written string) string {
	if strings.HasPrefix(written, "<") {
		written = written[1 : len(written)-1]
	}
	address := html.UnescapeString(escapedCharacter.ReplaceAllString(written, "$1"))
	return strings.TrimPrefix(address, "./")
}

// namedPicture returns the value under the address, which a page reads with and without percent encoding.
func namedPicture[T any](pictures map[string]T, address string) (T, bool) {
	picture, ok := pictures[address]
	if !ok {
		if decoded, err := url.PathUnescape(address); err == nil {
			picture, ok = pictures[decoded]
		}
	}
	return picture, ok
}
