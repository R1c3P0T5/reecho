package service

import (
	"html"
	"net/url"
	"regexp"
	"strings"
)

const linkTitle = `(?:[ \t]+(?:"[^"]*"|'[^']*'|\([^()]*\)))?[ \t]*`

const destination = `(<(?:\\.|[^<>\\])*>|(?:\\.|[^\s()<\\]|\((?:\\.|[^\s()\\])*\))(?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))*)`

var (
	pictureAddress    = regexp.MustCompile(`^!\[(?:\\.|[^\[\]\\]|\[(?:\\.|[^\[\]\\])*\])*\]\([ \t]*` + destination + linkTitle + `\)`)
	definitionAddress = regexp.MustCompile(`^ {0,3}\[(?:\\.|[^\[\]\\])+\]:[ \t]*` + destination + linkTitle + `\r?$`)
	escapedCharacter  = regexp.MustCompile("\\\\([!-/:-@\\[-`{-~])")
)

// replacePictureAddresses passes the address of each picture and each link definition outside code to replace,
// and writes what it returns in its place.
func replacePictureAddresses(text string, replace func(address string) (string, bool)) string {
	lines := strings.Split(text, "\n")
	prose, _ := scanMarkdown(lines)
	code := codeSpans(lines, prose)
	for _, i := range prose {
		lines[i] = replaceInLine(lines[i], code[i], replace)
	}
	return strings.Join(lines, "\n")
}

func replaceInLine(line string, code []codeSpan, replace func(string) (string, bool)) string {
	var replaced strings.Builder
	copied := 0
	substitute := func(start, end int) {
		if address, ok := replace(addressOf(line[start:end])); ok {
			replaced.WriteString(line[copied:start])
			replaced.WriteString(address)
			copied = end
		}
	}
	eachDestination(line, code, '!', pictureAddress, substitute)
	replaced.WriteString(line[copied:])
	return replaced.String()
}

// eachDestination passes where each address stands: that of a link definition, and those that pattern finds
// after the byte opening, outside code spans.
func eachDestination(line string, code []codeSpan, opening byte, pattern *regexp.Regexp, visit func(start, end int)) {
	if found := definitionAddress.FindStringSubmatchIndex(line); found != nil {
		visit(found[2], found[3])
	}
	for i := 0; i < len(line); i++ {
		rest, next := skipCode(code, i)
		if code = rest; next > i {
			i = next - 1
			continue
		}
		switch line[i] {
		case '\\':
			i++
		case opening:
			if found := pattern.FindStringSubmatchIndex(line[i:]); found != nil {
				visit(i+found[2], i+found[3])
				i += found[1] - 1
			}
		}
	}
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
