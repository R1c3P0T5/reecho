package service

import (
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctftime"
	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestCTFtimeEventIsGivenByPageOrNumber(t *testing.T) {
	t.Parallel()
	for _, entered := range []string{
		" 1234 ", "ctftime.org/event/1234", "www.ctftime.org/event/1234/", "https://ctftime.org/event/1234/tasks/",
	} {
		if number, err := ctftimeEventNumber(entered); err != nil || number != 1234 {
			t.Errorf("%q gave %d and %v, want 1234", entered, number, err)
		}
	}
	for _, entered := range []string{"", "0", "pwn", "https://ctf.example/event/1234", "ctftime.org/team/1234"} {
		if number, err := ctftimeEventNumber(entered); err == nil {
			t.Errorf("%q gave %d, want a refusal", entered, number)
		}
	}
}

func TestCTFtimeValuesAreOnesThatACompetitionTakes(t *testing.T) {
	t.Parallel()
	weight := 250.0
	offered := offeredByCTFtime(7, ctftime.Event{
		Title:       "Made-up\r\nCTF \u202e" + strings.Repeat("長", 100),
		Start:       "2027-03-02T10:00:00+00:00",
		Finish:      "2027-03-01T10:00:00+00:00",
		Website:     "javascript:alert(1)",
		Description: strings.Repeat("長", maxMarkdownBytes),
		Weight:      &weight,
	})
	if offered.EndsAt != nil || offered.StartsAt == nil || offered.Website != "" || offered.Weight != nil {
		t.Errorf("got %+v, want the unusable end, website and weight dropped", offered)
	}
	competition := model.Competition{Website: offered.Website, Weight: offered.Weight, Description: offered.Description}
	competition.CTFtimeURL = offered.CTFtimeURL
	if err := checkCompetitionDetails(&competition); err != nil {
		t.Errorf("a competition refuses the values, %v", err)
	}
	if name, err := trimTitle(offered.Name); err != nil || name != offered.Name {
		t.Errorf("a competition refuses the name %q, %v", offered.Name, err)
	}
}

func TestCTFtimeListLeavesOutUnusableEvents(t *testing.T) {
	t.Parallel()
	event := func(number int64, start, finish string) ctftime.Event {
		return ctftime.Event{Number: number, Title: "Made-up CTF", Start: start, Finish: finish}
	}
	listed := listedByCTFtime([]ctftime.Event{
		event(1, "2027-03-01T00:00:00Z", "2027-03-02T00:00:00Z"),
		event(2, "2027-01-01T00:00:00Z", "2027-01-02T00:00:00Z"),
		event(3, "soon", "2027-03-02T00:00:00Z"),
		event(4, "2027-02-01T00:00:00Z", "2027-03-02T00:00:00Z"),
	}, nil, time.Date(2027, 1, 15, 0, 0, 0, 0, time.UTC))
	if len(listed) != 2 || listed[0].Number != 4 || listed[1].Number != 1 {
		t.Errorf("got %+v, want the events 4 and 1", listed)
	}
}
