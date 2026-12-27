package service

import (
	"context"
	"errors"
	"math"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/R1c3P0T5/reecho/internal/ctftime"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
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
	if errors.Is(err, ctftime.ErrUnreachable) || errors.Is(err, ctftime.ErrUnreadable) {
		log.Warn("ctftime", "read of event %d failed, %v", number, err)
	}
	if err != nil {
		return model.CTFtimeEvent{}, err
	}
	return offeredByCTFtime(number, event), nil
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
		Name:        offeredName(event.Title),
		StartsAt:    offeredTime(event.Start),
		EndsAt:      offeredTime(event.Finish),
		Format:      offeredFormat(event.Format),
		CTFtimeURL:  ctftimeEventAddress(strconv.FormatInt(number, 10)),
		Description: offeredDescription(event.Description),
	}
	if offered.StartsAt != nil && offered.EndsAt != nil && !offered.EndsAt.After(*offered.StartsAt) {
		offered.EndsAt = nil
	}
	offered.Website, _ = trimWebAddress(event.Website, ErrInvalidWebsite)
	// CTFtime gives 0 to an event without a weight.
	if event.Weight != nil && *event.Weight > 0 {
		rounded := math.Round(*event.Weight*100) / 100
		offered.Weight, _ = normalizeWeight(&rounded)
	}
	return offered
}

func offeredName(title string) string {
	words := strings.FieldsFunc(title, func(r rune) bool { return unicode.IsSpace(r) || isControl(r) })
	name := []rune(strings.Join(words, " "))
	short, err := trimTitle(string(name[:min(len(name), maxTitleCharacters)]))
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
