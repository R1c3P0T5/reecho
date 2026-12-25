package mcpserver

import (
	"fmt"
	"math"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

// Bytes follow the cost in tokens better than characters do: a Chinese character takes three.
// The first four keep get_challenge below 50000 bytes. Claude Code saves a longer result to a file.
const (
	maxDescriptionBytes = 12000
	maxFindingsBytes    = 22000
	maxCommentsBytes    = 8000
	maxFlagsBytes       = 3000
	// Hints, attachments and announcements take their bytes from those of the description.
	maxHintsBytes         = 5000
	maxAttachmentsBytes   = 4000
	maxAnnouncementsBytes = 2500
	maxAnnouncementBytes  = 1000
	// An excerpt names no more linked challenges.
	maxAnnouncementChallenges = 20
	// Holds the longest comment whole, unless it is mostly escapes.
	maxPageBytes = 24000
)

const (
	readFindingHint           = "call get_finding with the number"
	readDescriptionHint       = "call get_challenge with description_from %d"
	readHintsHint             = "call get_challenge with hints_from %d"
	readChallengeCommentsHint = "call get_challenge with this count as comments_before"
	readCommentsHint          = "call get_finding with this count as comments_before"
	readFlagsHint             = "call get_flags with this count as flags_before"
	readAttachmentsHint       = "call list_attachments with attachments_from %d"
	readChangesHint           = "call get_challenge_changes with the same versions and diff_from %d"
	readAnnouncementsHint     = "call %s with announcements_from %%d"
	readWriteupHint           = "call get_writeup with text_from %d, and read every page before update_writeup"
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

// latestFlags adds the older accepted flags. They stay in the count, which is a position for get_flags.
func latestFlags(flags []flag) (shown []flag, omitted *omittedEntries) {
	latest, omitted := latestEntries(flags, maxFlagsBytes, readFlagsHint)
	shown = []flag{}
	for _, older := range flags[:len(flags)-len(latest)] {
		if older.Status == model.FlagAccepted {
			shown = append(shown, older)
		}
	}
	return append(shown, latest...), omitted
}

func entriesBefore[T any](entries []T, count int) []T {
	return entries[:min(max(count, 0), len(entries))]
}

// entriesFrom returns at least one entry from the position, if there is any, so that a reader can page through all of them.
func entriesFrom[T any](entries []T, position, maxBytes int, hint string) (shown []T, omitted *omittedEntries) {
	start := min(max(position, 0), len(entries))
	end := max(endWithin(entries, start, maxBytes), min(start+1, len(entries)))
	return entries[start:end], omittedFrom(end, len(entries), hint)
}

// firstEntries may return none, to stay within maxBytes.
func firstEntries[T any](entries []T, maxBytes int, hint string) (shown []T, omitted *omittedEntries) {
	end := endWithin(entries, 0, maxBytes)
	return entries[:end], omittedFrom(end, len(entries), hint)
}

// endWithin is the index after the last entry that fits together with all from start.
func endWithin[T any](entries []T, start, maxBytes int) int {
	left := allowance(maxBytes)
	end := start
	for end < len(entries) && left.spend(sizeOf(entries[end])) {
		end++
	}
	return end
}

func omittedFrom(end, count int, hint string) *omittedEntries {
	if end == count {
		return nil
	}
	return &omittedEntries{count - end, fmt.Sprintf(hint, end)}
}

// latestEntries returns at least one entry, so that a reader can page through all of them.
func latestEntries[T any](entries []T, maxBytes int, hint string) (shown []T, omitted *omittedEntries) {
	first := firstWithin(entries, maxBytes)
	if first > 0 && first == len(entries) {
		first--
	}
	return entries[first:], omittedBefore(first, hint)
}

// firstWithin is the index of the oldest entry that fits together with all newer ones.
func firstWithin[T any](entries []T, maxBytes int) int {
	left := allowance(maxBytes)
	first := len(entries)
	for first > 0 && left.spend(sizeOf(entries[first-1])) {
		first--
	}
	return first
}

func omittedBefore(first int, hint string) *omittedEntries {
	if first == 0 {
		return nil
	}
	return &omittedEntries{first, hint}
}
