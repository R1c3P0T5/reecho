package service

import (
	"context"
	"errors"
	"fmt"
	"math"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/R1c3P0T5/reecho/internal/ctftime"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	maxListedOrganizers = 5
	// A list shows what CTFtime wrote at more length than the name of a competition can have.
	maxListedCharacters = 200
)

var ErrInvalidCTFtimeEvent = errors.New("give the address of a CTFtime event page, or its number")

// CTFtimeEvent reads what a competition can take over from an event. It stores nothing.
func (s *Service) CTFtimeEvent(ctx context.Context, actor Actor, entered string) (model.CTFtimeEvent, error) {
	if err := authorize(actor, readCTFtime, noRole); err != nil {
		return model.CTFtimeEvent{}, err
	}
	number, err := ctftimeEventNumber(entered)
	if err != nil {
		return model.CTFtimeEvent{}, err
	}
	var event ctftime.Event
	err = s.whileRunning(ctx, func(ctx context.Context) error {
		event, err = s.ctftime.Event(ctx, number)
		return err
	})
	logCTFtimeFailure(fmt.Sprintf("event %d", number), err)
	if err != nil {
		return model.CTFtimeEvent{}, err
	}
	return offeredByCTFtime(number, event), nil
}

// CTFtimeEvents lists the events that are running or start soon, and the competitions of the team that link to one.
// It stores nothing.
func (s *Service) CTFtimeEvents(
	ctx context.Context, actor Actor, teamID string,
) ([]model.ListedCTFtimeEvent, error) {
	mayAdd := func(tx *store.Tx) error { return authorizeInTeam(tx, actor, editCompetitions, teamID) }
	if err := s.store.Read(ctx, mayAdd); err != nil {
		return nil, err
	}
	var events []ctftime.Event
	err := s.whileRunning(ctx, func(ctx context.Context) (err error) {
		events, err = s.ctftime.Upcoming(ctx)
		return err
	})
	logCTFtimeFailure("the event list", err)
	if err != nil {
		return nil, err
	}
	var linked map[string]model.LinkedCompetition
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := mayAdd(tx); err != nil {
			return err
		}
		linked, err = tx.CompetitionsByCTFtimeURL(teamID)
		return err
	})
	if err != nil {
		return nil, err
	}
	return listedByCTFtime(events, linked, time.Now()), nil
}

func logCTFtimeFailure(read string, err error) {
	if errors.Is(err, ctftime.ErrUnreachable) || errors.Is(err, ctftime.ErrUnreadable) {
		log.Warn("ctftime", "read of %s failed, %v", read, err)
	}
}

// listedByCTFtime leaves out the events that are over, or lack a name or a time.
func listedByCTFtime(
	events []ctftime.Event, linked map[string]model.LinkedCompetition, now time.Time,
) []model.ListedCTFtimeEvent {
	listed := []model.ListedCTFtimeEvent{}
	for _, event := range events {
		name, start, end := listedText(event.Title), offeredTime(event.Start), offeredTime(event.Finish)
		if name == "" || start == nil || end == nil || !end.After(*start) || !end.After(now) {
			continue
		}
		one := model.ListedCTFtimeEvent{
			Number: event.Number, Name: name, StartsAt: *start, EndsAt: *end,
			Format: offeredFormat(event.Format), Weight: listedWeight(event.Weight),
			Onsite: event.Onsite, HasLogo: event.Logo != "", Location: listedText(event.Location), Organizers: []string{},
		}
		for _, organizer := range event.Organizers[:min(len(event.Organizers), maxListedOrganizers)] {
			if organizer = listedText(organizer); organizer != "" {
				one.Organizers = append(one.Organizers, organizer)
			}
		}
		if event.Teams != nil && *event.Teams >= 0 {
			one.Teams = event.Teams
		}
		if competition, ok := linked[ctftimeEventAddress(strconv.FormatInt(event.Number, 10))]; ok {
			one.Competition = &competition
		}
		listed = append(listed, one)
	}
	slices.SortStableFunc(listed, func(a, b model.ListedCTFtimeEvent) int { return a.StartsAt.Compare(b.StartsAt) })
	return listed
}

// ctftimeEventNumber takes a number, or the address of a page of the event with or without its scheme.
func ctftimeEventNumber(entered string) (int64, error) {
	entered = strings.TrimSpace(entered)
	if !strings.Contains(entered, "/") {
		entered = "ctftime.org/event/" + entered
	}
	if !strings.Contains(entered, "://") {
		entered = "https://" + entered
	}
	number, ok := ctftimeEventOf(entered)
	if !ok {
		return 0, ErrInvalidCTFtimeEvent
	}
	return strconv.ParseInt(number, 10, 64)
}

// offeredByCTFtime shortens or drops whatever a competition would refuse.
func offeredByCTFtime(number int64, event ctftime.Event) model.CTFtimeEvent {
	offered := model.CTFtimeEvent{
		Number:      number,
		HasLogo:     event.Logo != "",
		Name:        offeredName(event.Title),
		StartsAt:    offeredTime(event.Start),
		EndsAt:      offeredTime(event.Finish),
		Format:      offeredFormat(event.Format),
		Weight:      offeredWeight(event.Weight),
		CTFtimeURL:  ctftimeEventAddress(strconv.FormatInt(number, 10)),
		Description: offeredDescription(event.Description),
	}
	if offered.StartsAt != nil && offered.EndsAt != nil && !offered.EndsAt.After(*offered.StartsAt) {
		offered.EndsAt = nil
	}
	offered.Website, _ = trimWebAddress(event.Website, ErrInvalidWebsite)
	return offered
}

// listedWeight keeps 0, which tells an event without rating points from one with no weight given.
func listedWeight(weight *float64) *float64 {
	if weight != nil && *weight == 0 {
		return new(float64)
	}
	return offeredWeight(weight)
}

// offeredWeight is nil for 0, which CTFtime gives to an event without a weight.
func offeredWeight(weight *float64) *float64 {
	if weight == nil || *weight <= 0 {
		return nil
	}
	rounded := math.Round(*weight*100) / 100
	offered, _ := normalizeWeight(&rounded)
	return offered
}

func offeredName(title string) string {
	return shortLine(title, maxTitleCharacters)
}

func listedText(text string) string {
	return shortLine(text, maxListedCharacters)
}

// shortLine makes one line of at most that many characters, or nothing where no character is visible.
func shortLine(text string, maxCharacters int) string {
	words := strings.FieldsFunc(text, func(r rune) bool { return unicode.IsSpace(r) || isControl(r) })
	line := []rune(strings.Join(words, " "))
	short, err := trimName(string(line[:min(len(line), maxCharacters)]), maxCharacters, ErrInvalidTitle)
	if err != nil {
		return ""
	}
	return short
}

func offeredTime(text string) *time.Time {
	at, err := time.Parse(time.RFC3339, text)
	if err != nil || !hasJSONYear(&at) {
		return nil
	}
	return wholeSeconds(&at)
}

func offeredFormat(format string) model.CompetitionFormat {
	switch strings.ToLower(format) {
	case "":
		return ""
	case "jeopardy":
		return model.FormatJeopardy
	case "attack-defense":
		return model.FormatAttackDefense
	}
	return model.FormatOther
}

func offeredDescription(description string) string {
	description = strings.TrimSpace(strings.ReplaceAll(description, "\r\n", "\n"))
	if len(description) <= maxMarkdownBytes {
		return description
	}
	end := maxMarkdownBytes
	for !utf8.RuneStart(description[end]) {
		end--
	}
	return description[:end]
}
