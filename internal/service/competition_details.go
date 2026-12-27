package service

import (
	"errors"
	"fmt"
	"math"
	"regexp"
	"slices"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const (
	maxWeight               = 100
	maxFlagFormatCharacters = 100
	maxTeamSize             = 10_000
	maxLinks                = 10
	maxLinkLabelCharacters  = 64
)

var (
	ErrInvalidFormat     = errors.New("the format must be jeopardy, attack_defense, other or empty")
	ErrInvalidWebsite    = fmt.Errorf("the website must be %s", webAddressRule)
	ErrInvalidCTFtimeURL = errors.New("the CTFtime URL must be like https://ctftime.org/event/1234")
	ErrInvalidWeight     = fmt.Errorf("the weight must be from 0 to %d with at most two decimals", maxWeight)
	ErrInvalidFlagFormat = fmt.Errorf(
		"the flag format must have at most %d characters and no line breaks or control characters", maxFlagFormatCharacters)
	ErrInvalidTeamSize = fmt.Errorf("the team size must be from 1 to %d", maxTeamSize)
	ErrInvalidLinks    = fmt.Errorf(
		"at most %d links are possible, each with a label of 1 to %d characters and %s",
		maxLinks, maxLinkLabelCharacters, webAddressRule)
)

var ctftimeEventPath = regexp.MustCompile(`^/event/([1-9][0-9]{0,8})(/|$)`)

func checkCompetitionDetails(c *model.Competition) (err error) {
	formats := []model.CompetitionFormat{"", model.FormatJeopardy, model.FormatAttackDefense, model.FormatOther}
	if !slices.Contains(formats, c.Format) {
		return ErrInvalidFormat
	}
	if c.Website, err = trimWebAddress(c.Website, ErrInvalidWebsite); err != nil {
		return err
	}
	if c.CTFtimeURL, err = normalizeCTFtimeURL(c.CTFtimeURL); err != nil {
		return err
	}
	if c.Weight, err = normalizeWeight(c.Weight); err != nil {
		return err
	}
	if c.FlagFormat, err = trimLine(c.FlagFormat, maxFlagFormatCharacters, ErrInvalidFlagFormat); err != nil {
		return err
	}
	if c.TeamSize != nil && (*c.TeamSize < 1 || *c.TeamSize > maxTeamSize) {
		return ErrInvalidTeamSize
	}
	if c.Links, err = trimLinks(c.Links); err != nil {
		return err
	}
	if len(c.Description) > maxMarkdownBytes {
		return ErrInvalidDescription
	}
	return nil
}

// normalizeCTFtimeURL accepts any page of an event.
func normalizeCTFtimeURL(address string) (string, error) {
	if strings.TrimSpace(address) == "" {
		return "", nil
	}
	number, ok := ctftimeEventOf(address)
	if !ok {
		return "", ErrInvalidCTFtimeURL
	}
	return ctftimeEventAddress(number), nil
}

// ctftimeEventOf returns the number of the event whose page the address is.
func ctftimeEventOf(address string) (number string, ok bool) {
	parsed, err := parseWebAddress(address)
	if err != nil {
		return "", false
	}
	host, event := strings.ToLower(parsed.Host), ctftimeEventPath.FindStringSubmatch(parsed.Path)
	if host != "ctftime.org" && host != "www.ctftime.org" || event == nil {
		return "", false
	}
	return event[1], true
}

func ctftimeEventAddress(number string) string {
	return "https://ctftime.org/event/" + number + "/"
}

func normalizeWeight(weight *float64) (*float64, error) {
	if weight == nil {
		return nil, nil
	}
	rounded := math.Round(*weight*100) / 100
	if *weight < 0 || *weight > maxWeight || rounded != *weight {
		return nil, ErrInvalidWeight
	}
	return weight, nil
}

func trimLinks(links []model.CompetitionLink) ([]model.CompetitionLink, error) {
	if len(links) > maxLinks {
		return nil, ErrInvalidLinks
	}
	trimmed := make([]model.CompetitionLink, 0, len(links))
	for _, link := range links {
		label, err := trimLine(link.Label, maxLinkLabelCharacters, ErrInvalidLinks)
		if err != nil {
			return nil, err
		}
		address, err := trimWebAddress(link.URL, ErrInvalidLinks)
		if err != nil {
			return nil, err
		}
		if address == "" || !strings.ContainsFunc(label, isVisible) {
			return nil, ErrInvalidLinks
		}
		trimmed = append(trimmed, model.CompetitionLink{Label: label, URL: address})
	}
	return trimmed, nil
}
