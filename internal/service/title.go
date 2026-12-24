package service

import (
	"fmt"
	"strings"
	"unicode"
	"unicode/utf8"
)

const maxTitleCharacters = 64

var ErrInvalidTitle = fmt.Errorf(
	"the name must have 1 to %d characters, a visible one among them, and no line breaks or control characters",
	maxTitleCharacters)

func trimTitle(title string) (string, error) {
	title, err := trimLine(title, maxTitleCharacters, ErrInvalidTitle)
	if err == nil && !strings.ContainsFunc(title, isVisible) {
		return "", ErrInvalidTitle
	}
	return title, err
}

// trimLine accepts empty text.
func trimLine(text string, maxCharacters int, invalid error) (string, error) {
	text = strings.TrimSpace(text)
	if utf8.RuneCountInString(text) > maxCharacters || strings.ContainsFunc(text, isControl) {
		return "", invalid
	}
	return text, nil
}

func isControl(r rune) bool {
	return unicode.IsControl(r) || unicode.In(r, unicode.Bidi_Control, unicode.Zl, unicode.Zp)
}

func isVisible(r rune) bool {
	// Hangul fillers are letters without a glyph.
	return unicode.In(r, unicode.L, unicode.N, unicode.P, unicode.S) &&
		!unicode.Is(unicode.Other_Default_Ignorable_Code_Point, r)
}
