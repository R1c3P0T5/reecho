package service

import (
	"html"
	"regexp"
	"slices"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const maxPictureAddressBytes = 2000

// The search is tolerant and not a parser: the web app looks up each picture that it renders by its address,
// so an address found in vain costs one request, and one that is missed stays a link.
var (
	htmlPicture = regexp.MustCompile(`(?is)<img\b(?:[^<>"']|"[^"]*"|'[^']*')*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))`)
	// The first group is the alt text, then an address in place, or the label of a definition.
	markdownPicture = regexp.MustCompile(`!\[((?:[^\[\]\\]|\\.|\[[^\[\]]*\])*)\]` +
		`(?:\(\s*(<[^<>\n]*>|(?:[^\s()]|\([^\s()]*\))+)|\[([^\[\]]*)\])?`)
	markdownDefinition = regexp.MustCompile(`(?m)^ {0,3}\[([^\[\]]+)\]:[ \t]*\n?[ \t]*(<[^<>\n]*>|\S+)`)
	// As the web app, decode only a reference that ends in a semicolon: "&region" of a query is not one.
	characterReference = regexp.MustCompile(`(?i)&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z][a-z\d]*);`)
)

// pictureAddresses returns the addresses of the pictures in Markdown that can have HTML, as written.
func pictureAddresses(texts ...string) (addresses []string) {
	seen := map[string]bool{}
	add := func(address string) {
		address = strings.TrimSpace(characterReference.ReplaceAllStringFunc(address, html.UnescapeString))
		lower := strings.ToLower(address)
		if address == "" || len(address) > maxPictureAddressBytes || seen[address] || strings.HasPrefix(lower, "data:") {
			return
		}
		seen[address] = true
		addresses = append(addresses, address)
	}
	written := func(address string) string {
		address = strings.TrimSuffix(strings.TrimPrefix(address, "<"), ">")
		return escapedCharacter.ReplaceAllString(address, "$1")
	}
	label := func(text string) string { return strings.ToLower(strings.Join(strings.Fields(text), " ")) }
	for _, text := range texts {
		defined := map[string]string{}
		for _, match := range markdownDefinition.FindAllStringSubmatch(text, -1) {
			if _, ok := defined[label(match[1])]; !ok {
				defined[label(match[1])] = written(match[2])
			}
		}
		for _, match := range markdownPicture.FindAllStringSubmatch(text, -1) {
			if match[2] != "" {
				add(written(match[2]))
				continue
			}
			name := match[3]
			if name == "" {
				name = match[1]
			}
			add(defined[label(name)])
		}
		for _, match := range htmlPicture.FindAllStringSubmatch(text, -1) {
			add(match[1] + match[2] + match[3])
		}
	}
	return addresses
}

func textsOf(challenge model.Challenge) []string {
	texts := []string{challenge.Description}
	for _, hint := range challenge.Hints {
		if hint.Content != nil {
			texts = append(texts, *hint.Content)
		}
	}
	return texts
}

// ShowsPictures tells whether the description or a hint has a stored picture now.
func ShowsPictures(challenge model.Challenge) bool {
	return slices.ContainsFunc(pictureAddresses(textsOf(challenge)...), func(address string) bool {
		return slices.ContainsFunc(challenge.Pictures, func(p model.ChallengePicture) bool { return p.Address == address })
	})
}
