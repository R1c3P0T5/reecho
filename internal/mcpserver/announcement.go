package mcpserver

import (
	"fmt"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type announcement struct {
	PublishedAt time.Time      `json:"published_at"`
	Title       *untrustedText `json:"title,omitempty"`
	Text        *untrustedText `json:"text"`
	// Withdrawn is true when the organizers have deleted it since.
	Withdrawn bool `json:"withdrawn,omitempty"`
	// TextIncomplete is true when CTFd has a longer text than Reecho stores.
	TextIncomplete bool     `json:"text_incomplete,omitempty"`
	Challenges     []string `json:"challenges,omitempty"`
	// An excerpt leaves out the challenges of a long list.
	OmittedChallenges *omittedEntries `json:"omitted_challenges,omitempty"`
	authorship
}

func newAnnouncement(actor service.Actor, a model.Announcement, text *untrustedText) announcement {
	return announcement{
		PublishedAt: a.PublishedAt, Title: optionalText(a.Title), Text: text, Challenges: a.ChallengeIDs,
		Withdrawn: a.WithdrawnAt != nil, TextIncomplete: a.Truncated, authorship: authorshipOf(actor, a.Actor),
	}
}

// announcementExcerpts names the tool that reads on from a position in the announcements.
func announcementExcerpts(
	actor service.Actor, announcements []model.Announcement, tool string,
) (shown []announcement, omitted *omittedEntries) {
	hint := fmt.Sprintf(readAnnouncementsHint, tool)
	for position, a := range announcements {
		shown = append(shown, excerptOfAnnouncement(actor, a, fmt.Sprintf(hint, position)))
	}
	return firstEntries(shown, maxAnnouncementsBytes, hint)
}

// excerptOfAnnouncement fits the budget of all announcements, so that the newest one is always shown.
func excerptOfAnnouncement(actor service.Actor, a model.Announcement, fullTextHint string) announcement {
	for textBytes := maxAnnouncementBytes; ; textBytes /= 2 {
		entry := newAnnouncement(actor, a, textWithin(a.Text, textBytes, fullTextHint))
		if left := len(a.ChallengeIDs) - maxAnnouncementChallenges; left > 0 {
			entry.Challenges = a.ChallengeIDs[:maxAnnouncementChallenges]
			entry.OmittedChallenges = &omittedEntries{left, fullTextHint}
		}
		if textBytes == 0 || sizeOf(entry) <= maxAnnouncementsBytes {
			return entry
		}
	}
}

func announcementsFrom(
	actor service.Actor, announcements []model.Announcement, position int, tool string,
) (shown []announcement, omitted *omittedEntries) {
	whole := []announcement{}
	for _, a := range announcements {
		whole = append(whole, newAnnouncement(actor, a, optionalText(a.Text)))
	}
	return entriesFrom(whole, position, maxPageBytes, fmt.Sprintf(readAnnouncementsHint, tool))
}
