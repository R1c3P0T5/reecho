package service

import (
	"fmt"
	"strings"
	"unicode"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// Heads the challenges that have no category.
const uncategorized = "Uncategorized"

// The level of the highest heading below that of a challenge.
const headingBelowChallenge = 4

// documentEntry is what a document shows of one challenge, apart from its competition and category.
type documentEntry struct {
	challenge model.Challenge
	// description is without HTML, and it and writeup have the paths of their pictures as seen from the document.
	description, writeup string
}

// challengeDocument is the README of one challenge.
func challengeDocument(competition string, entry documentEntry) string {
	return "# " + markdownLine(competition) + "\n\n## " + categoryHeading(entry.challenge.Category) + "\n\n" +
		entry.section()
}

// collectedDocument joins the entries, which come ordered by category, behind a table of contents.
func collectedDocument(competition string, entries []documentEntry) string {
	contents, sections := collectedParts(competition, entries)
	var document strings.Builder
	document.WriteString(contents)
	for _, section := range sections {
		document.WriteString(section.categoryHeading)
		fmt.Fprintf(&document, "\n<a id=%q></a>\n", section.anchor)
		document.WriteString(section.text)
	}
	return document.String()
}

// documentSection is the part of the collected document with one challenge.
type documentSection struct {
	// The table of contents links to the anchor.
	anchor string
	// The first section of a category has its heading.
	categoryHeading, text string
}

// collectedParts returns the table of contents of the collected document and its sections.
func collectedParts(competition string, entries []documentEntry) (string, []documentSection) {
	var contents strings.Builder
	sections := make([]documentSection, 0, len(entries))
	contents.WriteString("# " + markdownLine(competition) +
		"\n\n| Category | Challenge | Points | Solver |\n| --- | --- | ---: | --- |\n")
	for i, entry := range entries {
		challenge, number := entry.challenge, i+1
		// Sites make the anchor of a heading each in its own way, so the table links to an element instead.
		anchor := fmt.Sprintf("reecho-%d", number)
		category, points, solver := "", "", ""
		if challenge.Category != "" {
			category = markdownLine(challenge.Category)
		}
		if challenge.Points != nil {
			points = fmt.Sprint(*challenge.Points)
		}
		if user, ok := solverOf(challenge); ok {
			solver = markdownLine(user.Name)
		}
		fmt.Fprintf(&contents, "| %s | [%s](#%s) | %s | %s |\n",
			category, markdownLine(challenge.Name), anchor, points, solver)

		heading := ""
		if i == 0 || foldName(challenge.Category) != foldName(entries[i-1].challenge.Category) {
			heading = "\n## " + categoryHeading(challenge.Category) + "\n"
		}
		entry.writeup = closeHTML(suffixLabels(entry.writeup, fmt.Sprint(number)))
		sections = append(sections, documentSection{anchor, heading, "\n" + entry.section()})
	}
	return contents.String(), sections
}

func categoryHeading(category string) string {
	if category == "" {
		return uncategorized
	}
	return markdownLine(category)
}

// section is the heading of the challenge, who solved it, what the organizers say about it, and the writeup.
func (e documentEntry) section() string {
	blocks := []string{"### " + markdownLine(e.challenge.Name)}
	if solver, ok := solverOf(e.challenge); ok {
		blocks = append(blocks, "> "+blockStart(markdownLine(solver.Name)))
	}
	if facts := authorAndPoints(e.challenge); facts != "" {
		blocks = append(blocks, facts)
	}
	if description := describedChallenge(e.challenge, e.description); description != "" {
		blocks = append(blocks, strings.TrimSuffix(quoted(description), "\n"))
	}
	return strings.Join(blocks, "\n\n") + "\n\n" + nestMarkdown(e.writeup, headingBelowChallenge)
}

func authorAndPoints(challenge model.Challenge) string {
	var facts []string
	if challenge.Author != "" {
		facts = append(facts, "Author: "+markdownLine(challenge.Author))
	}
	if challenge.Points != nil {
		facts = append(facts, fmt.Sprintf("%d pts", *challenge.Points))
	}
	return strings.Join(facts, " · ")
}

// describedChallenge is the description and the connection.
func describedChallenge(challenge model.Challenge, description string) string {
	connection := visibleLine(challenge.Connection)
	switch {
	case connection == "":
		return description
	case description == "":
		return codeBlock("", connection)
	default:
		return description + "\n\n" + codeBlock("", connection)
	}
}

func quoted(text string) string {
	var quote strings.Builder
	for line := range strings.SplitSeq(text, "\n") {
		if line == "" {
			quote.WriteString(">\n")
			continue
		}
		quote.WriteString("> " + line + "\n")
	}
	return quote.String()
}

// codeBlock fences the text with more backticks than it has in a row.
func codeBlock(language, text string) string {
	if strings.TrimSpace(text) == "" {
		return ""
	}
	if !codeLanguage.MatchString(language) {
		language = ""
	}
	fence := strings.Repeat("`", max(3, longestBacktickRun(text)+1))
	return fence + language + "\n" + strings.TrimRight(text, "\n") + "\n" + fence
}

func longestBacktickRun(text string) (longest int) {
	for i := 0; i < len(text); i++ {
		run := backtickRun(text[i:])
		longest = max(longest, run)
		i += run
	}
	return longest
}

// visibleLine drops the characters that break a line or that hide or reorder text.
func visibleLine(text string) string {
	return strings.Map(func(r rune) rune {
		if unicode.In(r, unicode.Cc, unicode.Cf, unicode.Zl, unicode.Zp) {
			return -1
		}
		return r
	}, text)
}

// markdownLine writes a name so that Markdown shows it as it is, without the characters that hide or reorder text.
func markdownLine(name string) string {
	var escaped strings.Builder
	for _, r := range visibleLine(name) {
		// The punctuation that can format a heading or end a table cell. A backslash before the rest would only
		// clutter the source.
		if strings.ContainsRune("\\`*_[]<>&~#|", r) {
			escaped.WriteByte('\\')
		}
		escaped.WriteRune(r)
	}
	return escaped.String()
}

// blockStart keeps a line that starts a block from starting a list or a rule.
func blockStart(line string) string {
	if marker := strings.TrimLeft(line, "0123456789"); marker != "" && strings.ContainsRune("-+=.)", rune(marker[0])) {
		digits := len(line) - len(marker)
		return line[:digits] + `\` + marker
	}
	return line
}
