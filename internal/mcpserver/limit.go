package mcpserver

import (
	"math"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

// Bytes follow the cost in tokens better than characters do: a Chinese character takes three.
// With a cut description, the first three keep get_challenge near 44000 bytes.
const (
	maxFindingsBytes = 24000
	maxCommentsBytes = 8000
	maxFlagsBytes    = 4000
	// Holds the longest comment whole, unless it is mostly escapes.
	maxDiscussionBytes = 24000
	maxFlagTextsBytes  = 24000
)

const (
	readFindingHint   = "call get_finding with the number"
	readChallengeHint = "call get_challenge with full set to true"
	readCommentsHint  = "call get_finding with this count as comments_before"
	readFlagsHint     = "call get_flags with this count as flags_before"
)

type omittedFindings struct {
	Findings     []int64 `json:"findings"`
	DeadEnds     []int64 `json:"dead_ends,omitempty"`
	FullTextHint string  `json:"full_text_hint"`
}

type omittedEntries struct {
	Count        int    `json:"count"`
	FullTextHint string `json:"full_text_hint"`
}

// allowance is the number of bytes that a part of an answer may still take.
type allowance int

func (a *allowance) spend(size int) bool {
	if allowance(size) > *a {
		return false
	}
	*a -= allowance(size)
	return true
}

func sizeOf(value any) int {
	text, err := encode(value)
	if err != nil {
		return math.MaxInt
	}
	return len(text.Text)
}

// latestFindings takes the findings without their bodies first, dead ends before others, because they stop repeated work.
// What is left goes to the bodies. Newer ones go first in each step.
func latestFindings(actor service.Actor, findings []model.Finding) (shown []finding, omitted *omittedFindings) {
	left := allowance(maxFindingsBytes)
	entries := map[int64]finding{}
	for _, deadEnds := range []bool{true, false} {
		for _, f := range slices.Backward(findings) {
			entry := findingExcerpt(actor, f)
			if isDeadEnd(entry) != deadEnds {
				continue
			}
			entry.Body = withoutText(entry.Body, f.Body)
			if left.spend(sizeOf(entry)) {
				entries[f.Number] = entry
			}
		}
	}
	for _, f := range slices.Backward(findings) {
		entry, ok := entries[f.Number]
		if excerpt := findingExcerpt(actor, f); ok && left.spend(sizeOf(excerpt)-sizeOf(entry)) {
			entries[f.Number] = excerpt
		}
	}

	shown = []finding{}
	var numbers, deadEnds []int64
	for _, f := range findings {
		if entry, ok := entries[f.Number]; ok {
			shown = append(shown, entry)
			continue
		}
		numbers = append(numbers, f.Number)
		if isDeadEnd(findingExcerpt(actor, f)) {
			deadEnds = append(deadEnds, f.Number)
		}
	}
	if len(numbers) > 0 {
		omitted = &omittedFindings{numbers, deadEnds, readFindingHint}
	}
	return shown, omitted
}

func isDeadEnd(f finding) bool { return f.CloseReason == string(model.ReasonDeadEnd) }

// withoutText keeps an absent body absent.
func withoutText(shown *untrustedText, text string) *untrustedText {
	if shown == nil {
		return nil
	}
	return &untrustedText{FullLength: len(text), FullTextHint: readFindingHint}
}

// latestEntries returns at least one entry, so that a reader can page through all of them.
func latestEntries[T any](entries []T, maxBytes int, hint string) (shown []T, omitted *omittedEntries) {
	left := allowance(maxBytes)
	first := len(entries)
	for first > 0 && (left.spend(sizeOf(entries[first-1])) || first == len(entries)) {
		first--
	}
	if first > 0 {
		omitted = &omittedEntries{first, hint}
	}
	return entries[first:], omitted
}
