package service

import "strings"

type codeFence struct {
	marker  string
	inQuote bool
}

// withoutCode returns the text without code blocks and code spans, in time linear in its length.
// It does not know indented code in lists and quotes, nor that a heading or list item ends a code span.
func withoutCode(markdown string) string {
	var prose strings.Builder
	prose.Grow(len(markdown))
	var fence *codeFence
	paragraph, unindented, afterBlank := 0, "", true
	end := 0
	for line := range strings.Lines(markdown) {
		start := end
		end += len(line)
		inQuote := strings.HasPrefix(strings.TrimLeft(line, " \t"), ">")
		isCode := fence != nil && (inQuote || !fence.inQuote)
		if isCode {
			if fence.isClosedBy(line) {
				fence = nil
			}
		} else {
			fence = openedFence(line)
			isIndented := strings.HasPrefix(line, "    ") || strings.HasPrefix(line, "\t")
			isCode = fence != nil || isIndented && afterBlank && listMarkerLength(unindented) == 0
		}
		if isCode || strings.Trim(line, " \t>\r\n") == "" {
			writeWithoutSpans(&prose, markdown[paragraph:start])
			prose.WriteByte('\n')
			paragraph, afterBlank = end, true
			continue
		}
		afterBlank = false
		if line[0] != ' ' && line[0] != '\t' {
			unindented = line
		}
	}
	writeWithoutSpans(&prose, markdown[paragraph:])
	return prose.String()
}

// openedFence takes a fence in quotes and list items too.
func openedFence(line string) *codeFence {
	content := line
	for {
		length := max(listMarkerLength(content), len(content)-len(strings.TrimLeft(content, " \t>")))
		if length == 0 {
			break
		}
		content = content[length:]
	}
	afterMarker := strings.TrimLeft(content, "`")
	if afterMarker == content {
		afterMarker = strings.TrimLeft(content, "~")
	} else if strings.Contains(afterMarker, "`") {
		return nil
	}
	marker := content[:len(content)-len(afterMarker)]
	if len(marker) < 3 {
		return nil
	}
	return &codeFence{marker: marker, inQuote: strings.Contains(line[:len(line)-len(content)], ">")}
}

func (f codeFence) isClosedBy(line string) bool {
	if f.inQuote {
		line = strings.TrimLeft(line, " \t>")
	}
	line = strings.TrimSpace(line)
	return strings.HasPrefix(line, f.marker) && strings.Trim(line, f.marker[:1]) == ""
}

// listMarkerLength is 0 for a line that starts no list item.
func listMarkerLength(line string) (length int) {
	for length < min(len(line), 9) && '0' <= line[length] && line[length] <= '9' {
		length++
	}
	markers := ".)"
	if length == 0 {
		markers = "-*+"
	}
	if length+1 >= len(line) || strings.IndexByte(markers, line[length]) < 0 || strings.IndexByte(" \t", line[length+1]) < 0 {
		return 0
	}
	return length + 2
}

// writeWithoutSpans leaves out what is between a run of backticks and the next run of the same length.
func writeWithoutSpans(prose *strings.Builder, paragraph string) {
	if !strings.Contains(paragraph, "`") {
		prose.WriteString(paragraph)
		return
	}
	runs := backtickRuns(paragraph)
	for i := 0; i < len(paragraph); {
		switch paragraph[i] {
		case '\\':
			end := min(i+2, len(paragraph))
			prose.WriteString(paragraph[i:end])
			i = end
		case '`':
			length := backtickRun(paragraph[i:])
			// Each run leaves its list once, so that unclosed runs do not search the rest again.
			for len(runs[length]) > 0 && runs[length][0] <= i {
				runs[length] = runs[length][1:]
			}
			i += length
			if len(runs[length]) > 0 {
				i = runs[length][0] + length
			}
			prose.WriteByte(' ')
		default:
			prose.WriteByte(paragraph[i])
			i++
		}
	}
}

// backtickRuns returns where the runs of each length start.
func backtickRuns(paragraph string) map[int][]int {
	runs := map[int][]int{}
	for i := 0; i < len(paragraph); {
		length := backtickRun(paragraph[i:])
		if length > 0 {
			runs[length] = append(runs[length], i)
		}
		i += max(length, 1)
	}
	return runs
}

func backtickRun(text string) (length int) {
	for length < len(text) && text[length] == '`' {
		length++
	}
	return length
}
