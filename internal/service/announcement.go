package service

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	maxAnnouncementBytes              = 16 * 1024
	maxAnnouncementsOfCompetition     = 200
	maxAnnouncementTitleCharacters    = 200
	maxAnnouncementHeadlineCharacters = 100
)

var (
	ErrInvalidAnnouncement = fmt.Errorf(
		"the announcement must have a visible character and at most %d bytes", maxAnnouncementBytes)
	ErrInvalidAnnouncementTitle = fmt.Errorf(
		"the title can have at most %d characters and no line breaks or control characters", maxAnnouncementTitleCharacters)
	ErrAnnouncementLimitReached = fmt.Errorf(
		"a competition can have at most %d announcements", maxAnnouncementsOfCompetition)
	ErrAnnouncementManagedByCTFd = errors.New("a sync with CTFd manages this announcement: only its challenges can be changed here")
	ErrChallengeNotFound         = errors.New("the competition has no challenge with one of these IDs")
)

// Announcements returns those of the competition, newest first.
func (s *Service) Announcements(
	ctx context.Context, actor Actor, competitionID string,
) (announcements []model.Announcement, cursor int64, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, viewTeam, competitionID)
		if err != nil {
			return err
		}
		if cursor, err = tx.LastSeq(competition.TeamID); err != nil {
			return err
		}
		announcements, err = tx.Announcements(competitionID)
		return err
	})
	return announcements, cursor, err
}

// AddAnnouncement takes the title, the text and the challenges of the draft.
func (s *Service) AddAnnouncement(
	ctx context.Context, actor Actor, competitionID string, draft model.Announcement,
) (added model.Announcement, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, editAnnouncements, competitionID)
		if err != nil {
			return err
		}
		content := []any{"add announcement", competitionID, draft.Title, draft.Text, draft.ChallengeIDs}
		id, err := createOnce(tx, actor, content, func() (string, error) {
			return insertAnnouncement(tx, actor, competition, draft)
		})
		if err != nil {
			return err
		}
		added, err = tx.Announcement(id)
		return err
	})
	return added, err
}

func insertAnnouncement(
	tx *store.Tx, actor Actor, competition model.Competition, draft model.Announcement,
) (id string, err error) {
	draft.CompetitionID, draft.Actor, draft.PublishedAt, draft.Version = competition.ID, actor.author(), tx.Now(), 1
	if err := checkAnnouncementText(&draft); err != nil {
		return "", err
	}
	if err := checkAnnouncementLinks(tx, &draft); err != nil {
		return "", err
	}
	count, _, err := tx.CountAnnouncements(competition.ID)
	if err != nil {
		return "", err
	}
	if count >= maxAnnouncementsOfCompetition {
		return "", ErrAnnouncementLimitReached
	}
	if draft.ID, err = tx.CreateAnnouncement(draft); err != nil {
		return "", err
	}
	return draft.ID, recordAnnouncement(tx, actor, competition, draft, model.EventAnnouncementAdded, nil)
}

func (s *Service) EditAnnouncement(
	ctx context.Context, actor Actor, id string, edit model.AnnouncementEdit,
) (announcement model.Announcement, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		current, competition, err := authorizeAnnouncement(tx, actor, editAnnouncements, id)
		if err != nil {
			return err
		}
		if edit.Version != current.Version {
			return ErrVersionConflict
		}
		edited := current
		setIfGiven(&edited.Title, edit.Title)
		setIfGiven(&edited.Text, edit.Text)
		setIfGiven(&edited.ChallengeIDs, edit.ChallengeIDs)
		if err := checkAnnouncementLinks(tx, &edited); err != nil {
			return err
		}
		isRelinked := !slices.Equal(edited.ChallengeIDs, current.ChallengeIDs)
		edited.LinksCorrected = current.LinksCorrected || isRelinked && current.ExternalID != nil
		if isReworded(current, edited) {
			if current.ManagedBy == model.ManagedByPlatform {
				return ErrAnnouncementManagedByCTFd
			}
			// CTFd can have a text of any form, so only a new one is checked.
			if err := checkAnnouncementText(&edited); err != nil {
				return err
			}
			forgetPlatform(&edited)
		}
		if isReworded(current, edited) || isRelinked {
			edited.Version++
			if err := tx.UpdateAnnouncement(edited); err != nil {
				return err
			}
			if err := recordAnnouncementEdit(tx, actor, competition, current, edited); err != nil {
				return err
			}
		}
		announcement, err = tx.Announcement(id)
		return err
	})
	return announcement, err
}

func (s *Service) DeleteAnnouncement(ctx context.Context, actor Actor, id string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		announcement, competition, err := authorizeAnnouncement(tx, actor, editAnnouncements, id)
		if err != nil {
			return err
		}
		if announcement.ManagedBy == model.ManagedByPlatform {
			return ErrAnnouncementManagedByCTFd
		}
		if err := tx.DeleteAnnouncement(id); err != nil {
			return err
		}
		return recordAnnouncement(tx, actor, competition, announcement, model.EventAnnouncementDeleted, nil)
	})
}

func authorizeAnnouncement(
	tx *store.Tx, actor Actor, act action, id string,
) (announcement model.Announcement, competition model.Competition, err error) {
	announcement, err = tx.Announcement(id)
	if errors.Is(err, store.ErrNotFound) {
		return announcement, competition, authorize(actor, act, noRole)
	}
	if err != nil {
		return announcement, competition, err
	}
	competition, err = authorizeCompetition(tx, actor, act, announcement.CompetitionID)
	return announcement, competition, err
}

// forgetPlatform makes the words those of the member, which a later connection to the platform leaves alone.
func forgetPlatform(a *model.Announcement) {
	a.ExternalID, a.ExternalAt, a.PlatformURL = nil, nil, ""
	a.WithdrawnAt, a.Truncated, a.LinksCorrected = nil, false, false
}

func checkAnnouncementText(a *model.Announcement) error {
	if len(a.Text) > maxAnnouncementBytes || !strings.ContainsFunc(a.Text, isVisible) {
		return ErrInvalidAnnouncement
	}
	title, err := trimLine(a.Title, maxAnnouncementTitleCharacters, ErrInvalidAnnouncementTitle)
	if err != nil {
		return err
	}
	a.Title = title
	return nil
}

func checkAnnouncementLinks(tx *store.Tx, a *model.Announcement) error {
	a.ChallengeIDs = slices.Compact(slices.Sorted(slices.Values(a.ChallengeIDs)))
	challenges, err := tx.ChallengeKeys(a.CompetitionID)
	if err != nil {
		return err
	}
	for _, id := range a.ChallengeIDs {
		if !slices.ContainsFunc(challenges, func(c store.ChallengeKey) bool { return c.ID == id }) {
			return ErrChallengeNotFound
		}
	}
	return nil
}

func recordAnnouncement(
	tx *store.Tx, actor Actor, competition model.Competition, a model.Announcement, change model.EventType, details model.EventData,
) error {
	return recordForChallenges(tx, actor, a, model.Event{
		TeamID: competition.TeamID, Type: change, CompetitionID: &competition.ID, Data: details,
	})
}

// recordForChallenges adds the event once for each challenge that the announcement is about, because a reader
// can follow only one challenge. Without a challenge, the event is about the competition.
func recordForChallenges(tx *store.Tx, actor Actor, a model.Announcement, event model.Event) error {
	challengeIDs := []*string{nil}
	if len(a.ChallengeIDs) > 0 {
		challengeIDs = nil
		for _, id := range a.ChallengeIDs {
			challengeIDs = append(challengeIDs, &id)
		}
	}
	data := model.EventData{"announcement": a.ID, "headline": headlineOf(a)}
	maps.Copy(data, event.Data)
	event.Data = data
	for _, event.ChallengeID = range challengeIDs {
		if err := record(tx, actor, event); err != nil {
			return err
		}
	}
	return nil
}

// recordAnnouncementEdit tells each challenge what the edit means for it.
func recordAnnouncementEdit(
	tx *store.Tx, actor Actor, competition model.Competition, before, after model.Announcement,
) error {
	recordChange := func(change string, challengeIDs []string) error {
		about := after
		about.ChallengeIDs = challengeIDs
		details := model.EventData{"version": after.Version, "change": change}
		return recordAnnouncement(tx, actor, competition, about, model.EventAnnouncementEdited, details)
	}
	added := without(after.ChallengeIDs, before.ChallengeIDs)
	if isReworded(before, after) {
		if err := recordChange("text", without(after.ChallengeIDs, added)); err != nil {
			return err
		}
	}
	if len(added) > 0 {
		if err := recordChange("linked", added); err != nil {
			return err
		}
	}
	if removed := without(before.ChallengeIDs, after.ChallengeIDs); len(removed) > 0 {
		return recordChange("unlinked", removed)
	}
	return nil
}

func without(ids, excluded []string) (left []string) {
	for _, id := range ids {
		if !slices.Contains(excluded, id) {
			left = append(left, id)
		}
	}
	return left
}

func isReworded(before, after model.Announcement) bool {
	return before.Title != after.Title || before.Text != after.Text
}

// headlineOf is the title or else the first line of the text with a visible character, cut to a short value.
func headlineOf(a model.Announcement) string {
	for line := range strings.Lines(a.Title + "\n" + a.Text) {
		if !strings.ContainsFunc(line, isVisible) {
			continue
		}
		characters := []rune(strings.TrimSpace(strings.Map(func(r rune) rune {
			if isControl(r) {
				return ' '
			}
			return r
		}, line)))
		if len(characters) > maxAnnouncementHeadlineCharacters {
			return string(characters[:maxAnnouncementHeadlineCharacters-1]) + "…"
		}
		return string(characters)
	}
	return ""
}
