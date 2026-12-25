package mcpserver

import (
	"fmt"
	"slices"
	"strings"
)

// Above this product of the changed line counts, the lines are not matched with each other.
const maxMatchedPairs = 1 << 22

type diffLine struct {
	// mark is ' ' for a line that stays, '-' for a removed one and '+' for an added one.
	mark byte
	text string
}

// splitLines ends a line at every break that a reader sees, so that no line can hide another one.
func splitLines(text string) []string {
	if text == "" {
		return nil
	}
	return strings.Split(strings.NewReplacer("\r\n", "\n", "\r", "\n", "\u2028", "\n", "\u2029", "\n").Replace(text), "\n")
}

// writeDiff writes the changed lines with one line around them, and where each group of them starts.
func writeDiff(b *strings.Builder, before, after []string) {
	lines := diffLines(before, after)
	oldNumber, newNumber, shown := 1, 1, false
	isChanged := func(i int) bool { return i >= 0 && i < len(lines) && lines[i].mark != ' ' }
	for i, line := range lines {
		show := isChanged(i-1) || isChanged(i) || isChanged(i+1)
		if show && !shown {
			fmt.Fprintf(b, "@@ -%d +%d @@\n", oldNumber, newNumber)
		}
		if show {
			fmt.Fprintf(b, "%c%s\n", line.mark, line.text)
		}
		shown = show
		if line.mark != '+' {
			oldNumber++
		}
		if line.mark != '-' {
			newNumber++
		}
	}
}

func diffLines(before, after []string) []diffLine {
	shorter := min(len(before), len(after))
	start := 0
	for start < shorter && before[start] == after[start] {
		start++
	}
	end := 0
	for end < shorter-start && before[len(before)-1-end] == after[len(after)-1-end] {
		end++
	}
	return slices.Concat(
		marked(' ', before[:start]),
		matchLines(before[start:len(before)-end], after[start:len(after)-end]),
		marked(' ', before[len(before)-end:]))
}

// matchLines keeps a longest common subsequence of the lines.
func matchLines(before, after []string) (lines []diffLine) {
	if len(before)*len(after) > maxMatchedPairs {
		return append(marked('-', before), marked('+', after)...)
	}
	width := len(after) + 1
	// common[i*width+j] is the length of that subsequence of before[i:] and after[j:].
	common := make([]int32, (len(before)+1)*width)
	for i := len(before) - 1; i >= 0; i-- {
		for j := len(after) - 1; j >= 0; j-- {
			if before[i] == after[j] {
				common[i*width+j] = common[(i+1)*width+j+1] + 1
			} else {
				common[i*width+j] = max(common[(i+1)*width+j], common[i*width+j+1])
			}
		}
	}
	i, j := 0, 0
	for i < len(before) && j < len(after) {
		switch {
		case before[i] == after[j]:
			lines = append(lines, diffLine{' ', before[i]})
			i, j = i+1, j+1
		case common[(i+1)*width+j] >= common[i*width+j+1]:
			lines = append(lines, diffLine{'-', before[i]})
			i++
		default:
			lines = append(lines, diffLine{'+', after[j]})
			j++
		}
	}
	return slices.Concat(lines, marked('-', before[i:]), marked('+', after[j:]))
}

func marked(mark byte, texts []string) []diffLine {
	lines := make([]diffLine, len(texts))
	for i, text := range texts {
		lines[i] = diffLine{mark, text}
	}
	return lines
}
