package service

import (
	"context"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/rivo/uniseg"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	maxBioCharacters = 160
	// A character can be built of any number of code points, such as with combining marks.
	maxBioCodePoints = 8 * maxBioCharacters
)

var ErrInvalidBio = fmt.Errorf(
	"the bio can have at most %d characters and no control characters", maxBioCharacters)

var lineBreaks = regexp.MustCompile(`\s*[\t\n\v\f\r\x{85}\x{2028}\x{2029}]\s*`)

// trimBio joins the lines of the bio with a space. Text without a visible character is empty.
func trimBio(bio string) (string, error) {
	bio = strings.TrimSpace(lineBreaks.ReplaceAllString(bio, " "))
	if utf8.RuneCountInString(bio) > maxBioCodePoints || uniseg.GraphemeClusterCount(bio) > maxBioCharacters ||
		strings.ContainsFunc(bio, isControl) {
		return "", ErrInvalidBio
	}
	if !strings.ContainsFunc(bio, isVisible) {
		return "", nil
	}
	return bio, nil
}

const maxProfileLinks = 4

var ErrInvalidProfileLinks = fmt.Errorf(
	"a profile can have at most %d links, each a different http or https URL", maxProfileLinks)

// trimProfileLinks refuses a link twice, also with another case of the host or a slash at the end.
func trimProfileLinks(links []string) ([]string, error) {
	if len(links) > maxProfileLinks {
		return nil, ErrInvalidProfileLinks
	}
	trimmed := make([]string, 0, len(links))
	seen := map[string]bool{}
	for _, link := range links {
		link = strings.TrimSpace(link)
		address, err := parseWebAddress(link)
		if err != nil {
			return nil, ErrInvalidProfileLinks
		}
		address.Host = strings.ToLower(address.Host)
		key := address.Host + strings.TrimRight(address.EscapedPath(), "/") + "?" + address.RawQuery +
			"#" + address.EscapedFragment()
		key = address.Scheme + "://" + key
		if seen[key] {
			return nil, ErrInvalidProfileLinks
		}
		seen[key] = true
		trimmed = append(trimmed, link)
	}
	return trimmed, nil
}

// ChangeProfile replaces the profile of the actor, and records nothing when it stays the same.
func (s *Service) ChangeProfile(
	ctx context.Context, actor Actor, profile model.Profile,
) (account model.Account, err error) {
	if err := authorize(actor, changeOwnProfile, noRole); err != nil {
		return model.Account{}, err
	}
	if profile.Links, err = trimProfileLinks(profile.Links); err != nil {
		return model.Account{}, err
	}
	if profile.Discord, err = trimDiscordName(profile.Discord); err != nil {
		return model.Account{}, err
	}
	if profile.Bio, err = trimBio(profile.Bio); err != nil {
		return model.Account{}, err
	}
	if profile.Specialties, err = orderSpecialties(profile.Specialties); err != nil {
		return model.Account{}, err
	}
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := replaceProfile(tx, actor, profile); err != nil {
			return err
		}
		account, err = accountOf(tx, actor.user)
		return err
	})
	return account, err
}

func replaceProfile(tx *store.Tx, actor Actor, profile model.Profile) error {
	former, err := tx.Profile(actor.user.ID)
	if err != nil {
		return err
	}
	changes := profileChanges(former, profile)
	if len(changes) == 0 {
		return nil
	}
	if err := tx.SetProfile(actor.user.ID, profile); err != nil {
		return err
	}
	return recordProfile(tx, actor, changes)
}

// recordProfile also adds an event to each team of the actor, and to no other team.
func recordProfile(tx *store.Tx, actor Actor, changes model.EventData) error {
	teams, err := tx.Memberships(actor.user.ID)
	if err != nil {
		return err
	}
	for _, team := range teams {
		if err := record(tx, actor, model.Event{
			TeamID: team.TeamID, Type: model.EventMemberProfileChanged, Data: model.EventData{"user": actor.user.ID},
		}); err != nil {
			return err
		}
	}
	return recordSystem(tx, actor, model.SystemEvent{
		Type: model.EventProfileChanged, Subject: identity(actor.user), Data: changes,
	})
}

// profileChanges holds the former and the new value of each field that differs.
func profileChanges(former, changed model.Profile) model.EventData {
	changes := model.EventData{}
	if !slices.Equal(former.Links, changed.Links) {
		changes["links"] = model.EventData{"from": former.Links, "to": changed.Links}
	}
	if former.Discord != changed.Discord {
		changes["discord"] = model.EventData{"from": former.Discord, "to": changed.Discord}
	}
	if former.Bio != changed.Bio {
		changes["bio"] = model.EventData{"from": former.Bio, "to": changed.Bio}
	}
	if !slices.Equal(former.Specialties, changed.Specialties) {
		changes["specialties"] = model.EventData{"from": former.Specialties, "to": changed.Specialties}
	}
	return changes
}
