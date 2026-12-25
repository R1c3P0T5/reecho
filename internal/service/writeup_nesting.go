package service

import (
	"regexp"
	"strings"
)

var (
	headingLine = regexp.MustCompile(`^( {0,3})(#{1,6})([ \t].*)?$`)
	listItem    = regexp.MustCompile(`^ {0,3}(?:[-*+]|\d{1,9}[.)])[ \t]+`)
	fenceLine   = regexp.MustCompile("^ *(```+|~~~+)(.*)$")
)

// The blocks of HTML that only their end closes, by how they start.
var htmlEnds = []struct{ start, end string }{
	{"<!--", "-->"}, {"<pre", "</pre>"}, {"<script", "</script>"}, {"<style", "</style>"}, {"<textarea", "</textarea>"},
}

// nestMarkdown makes a text fit under a heading: its highest heading gets the level, and a block that it leaves open
// is closed, so that it cannot take in what follows. Everything else stays as it is.
func nestMarkdown(text string, level int) string {
	lines := strings.Split(strings.TrimRight(text, "\r\n"), "\n")
	prose, open := scanMarkdown(lines)
	var headings []int
	highest := 6
	for _, i := range prose {
		if heading := headingLine.FindStringSubmatch(strings.TrimSuffix(lines[i], "\r")); heading != nil {
			headings = append(headings, i)
			highest = min(highest, len(heading[2]))
		}
	}

	shift := max(0, level-highest)
	for _, i := range headings {
		hashes := headingLine.FindStringSubmatch(strings.TrimSuffix(lines[i], "\r"))[2]
		lines[i] = strings.Replace(lines[i], "#", strings.Repeat("#", 1+min(shift, 6-len(hashes))), 1)
	}
	if closing := open.closing(); closing != "" {
		lines = append(lines, closing)
	}
	return strings.Join(lines, "\n") + "\n"
}

// scanMarkdown returns the numbers of the lines outside blocks of code and HTML, and the block that stays open.
func scanMarkdown(lines []string) (prose []int, open openBlock) {
	// Where the text of the current list item starts, or 0 outside a list.
	item := 0
	indentedCode, blank := false, true
	for i, line := range lines {
		line = strings.TrimSuffix(line, "\r")
		if open.takes(line) {
			continue
		}
		indent := len(line) - len(strings.TrimLeft(line, " "))
		content := line
		if marker := listItem.FindString(line); marker != "" {
			item, content = len(marker), line[len(marker):]
			indent = item
		} else if indent < item && indent < len(line) {
			item = 0
		}
		if fence := fenceLine.FindStringSubmatch(content); fence != nil && indent-item <= 3 &&
			(fence[1][0] != '`' || !strings.Contains(fence[2], "`")) {
			open = openBlock{fence: fence[1], indent: indent, container: item}
			continue
		}
		isBlank := strings.TrimSpace(line) == ""
		indentedCode = (indentedCode || blank) && (isBlank || indent-item >= 4)
		blank = isBlank
		if indentedCode {
			continue
		}
		prose = append(prose, i)
		open = openedHTML(line)
	}
	return prose, open
}

// openBlock is a block of code or HTML that has not ended yet. The zero value is none.
type openBlock struct {
	fence string
	// indent is that of the fence, and container where the text of its list item starts, or 0.
	indent, container int
	htmlEnd           string
}

// takes reports whether the line belongs to the block, and ends the block with its last line.
func (b *openBlock) takes(line string) bool {
	trimmed := strings.TrimLeft(line, " ")
	indent := len(line) - len(trimmed)
	switch {
	case b.htmlEnd != "":
		if strings.Contains(strings.ToLower(line), b.htmlEnd) {
			*b = openBlock{}
		}
		return true
	case b.fence == "":
		return false
	// The list item ends, and its block with it.
	case trimmed != "" && indent < b.container:
		*b = openBlock{}
		return false
	}
	closing := strings.TrimRight(trimmed, " \t")
	if indent-b.container <= 3 && strings.HasPrefix(closing, b.fence) && strings.Trim(closing, b.fence[:1]) == "" {
		*b = openBlock{}
	}
	return true
}

// closing is the line that ends the block, or empty.
func (b openBlock) closing() string {
	if b.fence == "" {
		return b.htmlEnd
	}
	return strings.Repeat(" ", b.indent) + b.fence
}

func openedHTML(line string) openBlock {
	indented := strings.TrimLeft(line, " ")
	if len(line)-len(indented) > 3 {
		return openBlock{}
	}
	trimmed := strings.ToLower(indented)
	for _, html := range htmlEnds {
		if strings.HasPrefix(trimmed, html.start) && !strings.Contains(trimmed, html.end) {
			return openBlock{htmlEnd: html.end}
		}
	}
	return openBlock{}
}
