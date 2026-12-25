package service

import (
	"bytes"
	"regexp"
	"slices"
	"strings"

	"golang.org/x/net/html"
)

var (
	headingLine = regexp.MustCompile(`^( {0,3})(#{1,6})([ \t].*)?$`)
	listItem    = regexp.MustCompile(`^ {0,3}(?:[-*+]|\d{1,9}[.)])[ \t]+`)
	underline   = regexp.MustCompile(`^ {0,3}(=+|-+)[ \t]*$`)
	// A line that starts no paragraph: a list, quote, table, definition, element or rule.
	otherBlock = regexp.MustCompile(`^ {0,3}(?:(?:[-*+]|\d{1,9}[.)])[ \t]|[>|]|\[[^\]]*\]:|</?[a-zA-Z!]|(?:\*[ \t]*){3,}$|(?:_[ \t]*){3,}$)`)
	fenceLine  = regexp.MustCompile("^ *(```+|~~~+)(.*)$")
)

// The blocks of HTML that only their end closes, by how they start.
var htmlEnds = []struct{ start, end string }{
	{"<!--", "-->"}, {"<pre", "</pre>"}, {"<script", "</script>"}, {"<style", "</style>"}, {"<textarea", "</textarea>"}, {"<?", "?>"},
}

type heading struct {
	level  int
	indent string
	// The number of the line, and that of the line of "=" or "-" below a heading that is written so.
	line, underline int
}

// nestMarkdown makes a text fit under a heading: its highest heading gets the level, and a block that it leaves open
// is closed, so that it cannot take in what follows. Everything else stays as it is.
func nestMarkdown(text string, level int) string {
	lines := strings.Split(strings.TrimRight(text, "\r\n"), "\n")
	prose, open := scanMarkdown(lines)
	headings := markdownHeadings(lines, prose)
	highest := 6
	for _, heading := range headings {
		highest = min(highest, heading.level)
	}

	shift := max(0, level-highest)
	for _, heading := range headings {
		hashes := strings.Repeat("#", min(6, heading.level+shift))
		if heading.underline == 0 {
			lines[heading.line] = strings.Replace(lines[heading.line], strings.Repeat("#", heading.level), hashes, 1)
			continue
		}
		// Underlines have two levels only.
		var title []string
		for i := heading.line; i < heading.underline; i++ {
			title = append(title, strings.TrimSuffix(strings.TrimSpace(lines[i]), `\`))
			lines[i] = removedLine
		}
		lines[heading.line] = heading.indent + hashes + " " + strings.Join(title, " ")
		lines[heading.underline] = removedLine
	}
	lines = slices.DeleteFunc(lines, func(line string) bool { return line == removedLine })
	if closing := open.closing(); closing != "" {
		lines = append(lines, closing)
	}
	return strings.Join(lines, "\n") + "\n"
}

// No line of a text has a line feed.
const removedLine = "\n"

func markdownHeadings(lines []string, prose []int) (headings []heading) {
	// The first line of the paragraph, or -1 outside of one.
	paragraph, last := -1, -1
	inOther := false
	for _, i := range prose {
		line := strings.TrimSuffix(lines[i], "\r")
		if i != last+1 || strings.TrimSpace(line) == "" {
			paragraph, inOther = -1, false
		}
		last = i
		mark := underline.FindStringSubmatch(line)
		switch found := headingLine.FindStringSubmatch(line); {
		case found != nil:
			headings = append(headings, heading{level: len(found[2]), line: i})
			paragraph, inOther = -1, false
		case mark != nil && paragraph >= 0:
			level := 1
			if mark[1][0] == '-' {
				level = 2
			}
			indent := lines[paragraph][:len(lines[paragraph])-len(strings.TrimLeft(lines[paragraph], " "))]
			headings = append(headings, heading{level: level, indent: indent, line: paragraph, underline: i})
			paragraph = -1
		// A rule.
		case mark != nil:
			inOther = false
		case otherBlock.MatchString(line):
			paragraph, inOther = -1, true
		case !inOther && paragraph < 0 && strings.TrimSpace(line) != "":
			paragraph = i
		}
	}
	return headings
}

// scanMarkdown returns the numbers of the lines outside blocks of code and HTML, and the block that stays open.
func scanMarkdown(lines []string) (prose []int, open openBlock) {
	return scanBlocks(lines, func(i int) openBlock { return openedHTML(lines[i]) })
}

// scanBlocks is scanMarkdown, with the block that a line of prose opens left to the caller.
func scanBlocks(lines []string, opened func(int) openBlock) (prose []int, open openBlock) {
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
		open = opened(i)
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

// Elements that hide or take in what follows when nothing closes them.
var enclosingElements = map[string]bool{
	"details": true, "iframe": true, "script": true, "select": true, "style": true, "svg": true, "table": true,
	"template": true, "textarea": true, "title": true,
}

// closeHTML ends the elements that a writeup leaves open and makes text of open comments, so that the next challenge
// shows.
func closeHTML(text string) string {
	lines := strings.Split(strings.TrimSuffix(text, "\n"), "\n")
	prose, last := scanEscapingUnended(lines)
	code := codeSpans(lines, prose)
	var open []string
	for from := 0; from < len(prose); {
		// HTML ends at a blank line, and "-->" below it is text.
		to := from + 1
		for to < len(prose) && prose[to] == prose[to-1]+1 && strings.TrimSpace(lines[prose[to]]) != "" {
			to++
		}
		first, end := prose[from], prose[to-1]+1
		from = to
		block := strings.Join(lines[first:end], "\n")
		shown := withoutSpans(lines[first:end], code[first:end])
		comment := openComment(shown)
		if comment >= 0 && !endsAsBlock(lines, first, end, len(shown)-comment) {
			block = block[:comment] + escapeComments(block[comment:], shown[comment:])
			shown = shown[:comment] + escapeComments(shown[comment:], shown[comment:])
			copy(lines[first:end], strings.Split(block, "\n"))
		}
		open = openElements(open, shown)
	}
	if closing := last.closing(); closing != "" {
		lines = append(lines, closing)
	}
	for _, name := range slices.Backward(open) {
		lines = append(lines, "", "</"+name+">")
	}
	return strings.Join(lines, "\n") + "\n"
}

// scanEscapingUnended is scanMarkdown after it makes text of each comment block that no line ends. The lines below
// such a comment are Markdown then, and can leave a block of their own open.
func scanEscapingUnended(lines []string) (prose []int, open openBlock) {
	lastEnd := -1
	for i, line := range lines {
		if strings.Contains(line, "-->") {
			lastEnd = i
		}
	}
	return scanBlocks(lines, func(i int) openBlock {
		block := openedHTML(lines[i])
		if block.htmlEnd != "-->" || i < lastEnd {
			return block
		}
		lines[i] = strings.Replace(lines[i], "<!--", "&lt;!--", 1)
		return openBlock{}
	})
}

var elementLine = regexp.MustCompile(`^ {0,3}</?[a-zA-Z]`)

// endsAsBlock reports whether the comment that starts so many bytes before the end of lines[first:end] is a block that
// a line below ends. The tokenizer does not see that line.
func endsAsBlock(lines []string, first, end, fromEnd int) bool {
	opener := lines[end-1]
	if openedHTML(opener).htmlEnd != "-->" || fromEnd != len(strings.TrimLeft(opener, " ")) {
		return false
	}
	// The block of an element ends at a blank line, and takes the comment with it.
	if !slices.ContainsFunc(lines[first:end-1], elementLine.MatchString) {
		return true
	}
	for _, line := range lines[end:] {
		if strings.Contains(line, "-->") {
			return true
		}
		if strings.TrimSpace(line) == "" {
			break
		}
	}
	return false
}

// withoutSpans joins the lines with spaces in place of the code spans, so that positions stay.
func withoutSpans(lines []string, code [][]codeSpan) string {
	masked := make([]string, len(lines))
	for i, line := range lines {
		text := []byte(line)
		for _, span := range code[i] {
			copy(text[span.start:span.end], bytes.Repeat([]byte(" "), span.end-span.start))
		}
		masked[i] = string(text)
	}
	return strings.Join(masked, "\n")
}

// escapeComments makes text of each start of a comment, except in the code that is missing in shown.
func escapeComments(text, shown string) string {
	var escaped strings.Builder
	for {
		at := strings.Index(shown, "<!--")
		if at < 0 {
			return escaped.String() + text
		}
		escaped.WriteString(text[:at] + "&lt;")
		text, shown = text[at+1:], shown[at+1:]
	}
}

// openComment is where the comment starts that the text does not end, or -1.
func openComment(text string) int {
	tokens := html.NewTokenizer(strings.NewReader(text))
	at := 0
	for {
		kind, raw := tokens.Next(), tokens.Raw()
		if kind == html.ErrorToken {
			return -1
		}
		if kind == html.CommentToken && bytes.HasPrefix(raw, []byte("<!--")) &&
			!bytes.HasSuffix(raw, []byte("-->")) && !bytes.HasSuffix(raw, []byte("--!>")) {
			return at
		}
		at += len(raw)
	}
}

// openElements adds to the open elements those that the text opens, and takes away those that it closes.
func openElements(open []string, text string) []string {
	tokens := html.NewTokenizer(strings.NewReader(text))
	for {
		kind := tokens.Next()
		if kind == html.ErrorToken {
			return open
		}
		if kind != html.StartTagToken && kind != html.EndTagToken {
			continue
		}
		name := tokens.Token().Data
		switch last := lastIndex(open, name); {
		case !enclosingElements[name]:
		case kind == html.StartTagToken:
			open = append(open, name)
		case last >= 0:
			open = slices.Delete(open, last, last+1)
		}
	}
}

func lastIndex(names []string, name string) int {
	for i, open := range slices.Backward(names) {
		if open == name {
			return i
		}
	}
	return -1
}
