package service

import (
	"fmt"
	"slices"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/store"
)

const maxMentionsOfComment = 10

var ErrTooManyMentions = fmt.Errorf("a comment can mention at most %d members", maxMentionsOfComment)

// mentionedNames returns the lowercase words after a sign outside code and addresses. Punctuation can follow the name in a word.
func mentionedNames(markdown string) (words []string) {
	if !strings.ContainsAny(markdown, "@＠") {
		return nil
	}
	prose := withoutCode(markdown)
	before := byte(' ')
	for i := 0; i < len(prose); {
		if length := urlLength(prose[i:]); length > 0 {
			before = ' '
			i += length
			continue
		}
		length := signLength(prose[i:])
		if length == 0 {
			before = prose[i]
			i++
			continue
		}
		i += length
		// The sign is escaped, or part of an email address.
		isPartOfWord := isLetterOrDigit(before) || strings.IndexByte(`+@\`, before) >= 0
		if name := prose[i : i+nameLength(prose[i:])]; name != "" && !isPartOfWord {
			words = append(words, strings.ToLower(name))
		}
		before = '@'
	}
	return words
}

// signLength takes the full-width sign of Chinese input too.
func signLength(text string) int {
	switch {
	case text[0] == '@':
		return 1
	case strings.HasPrefix(text, "＠"):
		return len("＠")
	}
	return 0
}

// nameLength counts the characters that namePattern allows.
func nameLength(text string) (length int) {
	for length < min(len(text), 32) && (isLetterOrDigit(text[length]) || strings.IndexByte("._-", text[length]) >= 0) {
		length++
	}
	return length
}

// urlLength ends an address at the characters that come after it in Chinese text and Markdown.
func urlLength(text string) (length int) {
	if text[0]|0x20 != 'h' {
		return 0
	}
	start := strings.ToLower(text[:min(len(text), len("https://"))])
	if !strings.HasPrefix(start, "http://") && start != "https://" {
		return 0
	}
	for length < len(text) && text[length] > ' ' && text[length] <= '~' && strings.IndexByte("()<>", text[length]) < 0 {
		length++
	}
	return length
}

func isLetterOrDigit(c byte) bool {
	return '0' <= c && c <= '9' || 'a' <= c|0x20 && c|0x20 <= 'z'
}

// mentionedMembers returns the IDs of the members of the team that the words name.
func mentionedMembers(tx *store.Tx, teamID string, words []string) ([]string, error) {
	mentioned := []string{}
	if len(words) == 0 {
		return mentioned, nil
	}
	team, err := tx.Team(teamID)
	if err != nil {
		return nil, err
	}
	memberIDs := map[string]string{}
	for _, member := range team.Members {
		memberIDs[strings.ToLower(member.Name)] = member.ID
	}
	for _, word := range words {
		id := memberNamed(memberIDs, word)
		if id != "" && !slices.Contains(mentioned, id) {
			mentioned = append(mentioned, id)
		}
	}
	if len(mentioned) > maxMentionsOfComment {
		return nil, ErrTooManyMentions
	}
	return mentioned, nil
}

// memberNamed prefers the longest name, because the punctuation after a name can also be part of it.
func memberNamed(memberIDs map[string]string, word string) (id string) {
	shortest := max(1, len(strings.TrimRight(word, "._-")))
	for length := len(word); length >= shortest; length-- {
		if id := memberIDs[word[:length]]; id != "" {
			return id
		}
	}
	return ""
}
