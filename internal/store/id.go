package store

import (
	"crypto/rand"
	"strings"
)

// The tables check this length as well.
const idCharacters = 12

// newID returns 60 random bits in base32.
func newID() string {
	return strings.ToLower(rand.Text()[:idCharacters])
}
