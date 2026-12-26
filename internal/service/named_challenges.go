package service

import (
	"maps"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"

	"github.com/R1c3P0T5/reecho/internal/store"
)

// maxNamedChallenges bounds the events of one announcement, which has one for each of its challenges.
const maxNamedChallenges = 50

// challengeNames finds challenges by name as the form for an announcement does in web/src/named-challenges.ts.
// It searches all of them in one pass over a text (Aho-Corasick), so that neither a long text nor many names can make
// a sync take long.
type challengeNames struct {
	// longestFirst keeps "Baby pwn" from being found in "Baby pwn 2".
	longestFirst []challengeName
	// next and nodes are a tree of the bytes of the folded names, with the root at 0.
	next  map[nameStep]int
	nodes []nameNode
}

type nameNode struct {
	// fail is the node of the longest end of the bytes to here that the tree has too.
	fail int
	// shorter is the next node along fail at which a name ends, or 0.
	shorter int
	// ending holds the indexes in longestFirst of the names that end here.
	ending []int
}

type nameStep struct {
	node int
	b    byte
}

type challengeName struct {
	name, folded string
	ids          []string
	// matchesCase is true for an ordinary word such as "login", which a text can hold without meaning the challenge.
	matchesCase bool
	// hasTwin is true when another name differs only in case.
	hasTwin bool
}

var ordinaryWord = regexp.MustCompile(`^[A-Z]?[a-z]+$`)

func newChallengeNames(challenges []store.ChallengeKey) challengeNames {
	ids, spellings := map[string][]string{}, map[string]int{}
	for _, challenge := range challenges {
		name := oneSpaced(strings.TrimSpace(norm.NFKC.String(challenge.Name)))
		// A name such as "?" or "A" appears in any text. NFKC can make a name many times longer than a challenge can
		// have, which every search would pay for.
		length := utf8.RuneCountInString(name)
		if length < 2 || length > maxChallengeNameCharacters || !strings.ContainsFunc(name, isLetterOrNumber) {
			continue
		}
		if len(ids[name]) == 0 {
			spellings[foldCase(name)]++
		}
		ids[name] = append(ids[name], challenge.ID)
	}
	names := challengeNames{next: map[nameStep]int{}, nodes: []nameNode{{}}}
	for name, ids := range ids {
		folded := foldCase(name)
		names.longestFirst = append(names.longestFirst, challengeName{
			name: name, folded: folded, ids: ids, matchesCase: ordinaryWord.MatchString(name), hasTwin: spellings[folded] > 1,
		})
	}
	slices.SortFunc(names.longestFirst, func(a, b challengeName) int {
		if byLength := utf8.RuneCountInString(b.name) - utf8.RuneCountInString(a.name); byLength != 0 {
			return byLength
		}
		return strings.Compare(a.name, b.name)
	})
	names.buildTree()
	return names
}

// buildTree adds the nodes level by level, because a node needs those that are nearer to the root.
func (n *challengeNames) buildTree() {
	at := make([]int, len(n.longestFirst))
	for depth, isDeeper := 0, true; isDeeper; depth++ {
		isDeeper = false
		for i, name := range n.longestFirst {
			if depth >= len(name.folded) {
				continue
			}
			isDeeper = true
			at[i] = n.child(at[i], name.folded[depth])
			if depth == len(name.folded)-1 {
				n.nodes[at[i]].ending = append(n.nodes[at[i]].ending, i)
			}
		}
	}
}

// child returns the node after the byte, and adds it first if the tree has none.
func (n *challengeNames) child(parent int, b byte) int {
	if node := n.next[nameStep{parent, b}]; node != 0 {
		return node
	}
	added := nameNode{}
	if parent != 0 {
		added.fail = n.step(n.nodes[parent].fail, b)
		added.shorter = n.nodes[added.fail].shorter
		if len(n.nodes[added.fail].ending) > 0 {
			added.shorter = added.fail
		}
	}
	n.next[nameStep{parent, b}] = len(n.nodes)
	n.nodes = append(n.nodes, added)
	return len(n.nodes) - 1
}

// step returns the node of the longest end that the tree has of the bytes to the node and b.
func (n challengeNames) step(node int, b byte) int {
	for {
		if next := n.next[nameStep{node, b}]; next != 0 || node == 0 {
			return next
		}
		node = n.nodes[node].fail
	}
}

// in returns the IDs of the challenges that the text names as whole words, in their order.
func (n challengeNames) in(text string) (ids []string) {
	text = oneSpaced(norm.NFKC.String(text))
	found := n.occurrences(text)
	// taken hides a found name from the shorter names.
	taken := make([]bool, len(text))
	for _, i := range slices.Sorted(maps.Keys(found)) {
		name := n.longestFirst[i]
		free := freeSpans(found[i], taken)
		if len(free) == 0 {
			continue
		}
		if ids = append(ids, name.ids...); len(ids) >= maxNamedChallenges {
			ids = ids[:maxNamedChallenges]
			break
		}
		if name.hasTwin {
			continue
		}
		for _, s := range free {
			for at := s.start; at < s.end; at++ {
				taken[at] = true
			}
		}
	}
	slices.Sort(ids)
	return ids
}

type span struct{ start, end int }

// occurrences returns where each name stands as whole words, by its index in longestFirst.
func (n challengeNames) occurrences(text string) map[int][]span {
	folded, found := foldCase(text), map[int][]span{}
	node := 0
	for at := range len(folded) {
		node = n.step(node, folded[at])
		end := at + 1
		if isInsideWord(folded, end) {
			continue
		}
		for ending := node; ending != 0; ending = n.nodes[ending].shorter {
			for _, i := range n.nodes[ending].ending {
				name := n.longestFirst[i]
				start := end - len(name.folded)
				if !isInsideWord(folded, start) && (!name.matchesCase || text[start:end] == name.name) {
					found[i] = append(found[i], span{start, end})
				}
			}
		}
	}
	return found
}

// freeSpans returns the spans that overlap neither a taken part of the text nor each other, from the left.
func freeSpans(spans []span, taken []bool) (free []span) {
	end := 0
	for _, s := range spans {
		if s.start >= end && !slices.Contains(taken[s.start:s.end], true) {
			free, end = append(free, s), s.end
		}
	}
	return free
}

// oneSpaced gives any space between two words one form.
func oneSpaced(text string) string {
	var spaced strings.Builder
	spaced.Grow(len(text))
	wasSpace := false
	for _, r := range text {
		isSpace := unicode.IsSpace(r)
		switch {
		case !isSpace:
			spaced.WriteRune(r)
		case !wasSpace:
			spaced.WriteByte(' ')
		}
		wasSpace = isSpace
	}
	return spaced.String()
}

// isInsideWord reports whether the position is between two characters of one word.
func isInsideWord(text string, position int) bool {
	before, _ := utf8.DecodeLastRuneInString(text[:position])
	after, _ := utf8.DecodeRuneInString(text[position:])
	return isWordCharacter(before) && isWordCharacter(after)
}

// isWordCharacter leaves out the scripts that put no spaces between words.
func isWordCharacter(r rune) bool {
	return (isLetterOrNumber(r) || r == '_') && !unicode.In(r, unicode.Han, unicode.Hiragana, unicode.Katakana, unicode.Hangul)
}

// foldCase gives letters that differ only in case one form, of the same length, so that a position in the folded
// text is one in the text.
func foldCase(text string) string {
	return strings.Map(func(r rune) rune {
		first := r
		for other := unicode.SimpleFold(r); other != r; other = unicode.SimpleFold(other) {
			if other < first && utf8.RuneLen(other) == utf8.RuneLen(r) {
				first = other
			}
		}
		return first
	}, text)
}
