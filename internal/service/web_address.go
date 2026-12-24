package service

import (
	"errors"
	"fmt"
	"net/url"
	"strings"
	"unicode"
	"unicode/utf8"
)

const maxWebAddressCharacters = 2000

var webAddressRule = fmt.Sprintf(
	"an http or https address of at most %d characters without a user name, password or spaces", maxWebAddressCharacters)

var errNoWebAddress = errors.New("not a web address")

// trimWebAddress accepts empty text.
func trimWebAddress(address string, invalid error) (string, error) {
	address = strings.TrimSpace(address)
	if address == "" {
		return "", nil
	}
	if _, err := parseWebAddress(address); err != nil {
		return "", invalid
	}
	return address, nil
}

func parseWebAddress(address string) (*url.URL, error) {
	address = strings.TrimSpace(address)
	if utf8.RuneCountInString(address) > maxWebAddressCharacters ||
		strings.ContainsFunc(address, unicode.IsSpace) || strings.ContainsFunc(address, isControl) {
		return nil, errNoWebAddress
	}
	parsed, err := url.Parse(address)
	if err != nil {
		return nil, errNoWebAddress
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" || parsed.Hostname() == "" || parsed.User != nil {
		return nil, errNoWebAddress
	}
	return parsed, nil
}
