package service

import (
	"cmp"
	"context"
	"fmt"
	"maps"
	"math"
	"slices"
	"strings"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	// maxNotificationsInTeam is for each user. A new one replaces the oldest.
	maxNotificationsInTeam = 500
	maxExcerptCharacters   = 200
)

// Notifications returns those of the actor before the number, newest first, or the newest when before is 0.
func (s *Service) Notifications(
	ctx context.Context, actor Actor, filter model.NotificationFilter, before int64, limit int,
) (page model.NotificationPage, err error) {
	if err := authorize(actor, readNotifications, noRole); err != nil {
		return page, err
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if page.Unread, err = tx.CountUnreadNotifications(actor.user.ID); err != nil {
			return err
		}
		found, err := tx.NotificationsBefore(actor.user.ID, filter, cmp.Or(before, math.MaxInt64), limit+1)
		page.Notifications, page.More = cutPage(found, limit)
		for _, notification := range page.Notifications {
			if notification.Excerpt != nil {
				*notification.Excerpt = excerptOf(*notification.Excerpt)
			}
		}
		return err
	})
	return page, err
}

// excerptOf joins the lines, so that a few lines of a list show as much as they can.
func excerptOf(comment string) string {
	line := []rune(strings.Join(strings.Fields(comment), " "))
	if len(line) <= maxExcerptCharacters {
		return string(line)
	}
	return string(line[:maxExcerptCharacters]) + "…"
}

func (s *Service) ReadNotification(ctx context.Context, actor Actor, number int64) (unread int, err error) {
	return s.markRead(ctx, actor, func(tx *store.Tx) error { return tx.ReadNotification(actor.user.ID, number) })
}

// ReadNotificationsUpTo leaves those unread that came after the number.
func (s *Service) ReadNotificationsUpTo(ctx context.Context, actor Actor, number int64) (unread int, err error) {
	return s.markRead(ctx, actor, func(tx *store.Tx) error { return tx.ReadNotificationsUpTo(actor.user.ID, number) })
}

// ReadChallengeNotificationsUpTo leaves those of announcements, which can be about several challenges.
func (s *Service) ReadChallengeNotificationsUpTo(
	ctx context.Context, actor Actor, challengeID string, number int64,
) (unread int, err error) {
	return s.markRead(ctx, actor, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		return tx.ReadChallengeNotificationsUpTo(actor.user.ID, challengeID, number)
	})
}

// markRead leaves no event, because what someone has read is not for the team.
func (s *Service) markRead(ctx context.Context, actor Actor, mark func(*store.Tx) error) (unread int, err error) {
	if err := authorize(actor, readNotifications, noRole); err != nil {
		return 0, err
	}
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := mark(tx); err != nil {
			return err
		}
		unread, err = tx.CountUnreadNotifications(actor.user.ID)
		return err
	})
	return unread, err
}

// addNotifications runs after the changes of a transaction, which are one operation.
func addNotifications(tx *store.Tx) error {
	chosen, err := eventsToNotify(tx)
	if err != nil {
		return err
	}
	inOrder := slices.SortedFunc(maps.Keys(chosen), func(a, b topic) int { return cmp.Compare(chosen[a].Seq, chosen[b].Seq) })
	type recipient struct{ teamID, userID string }
	recipients := map[recipient]bool{}
	for _, about := range inOrder {
		event := chosen[about]
		added := store.NewNotification{UserID: about.userID, TeamID: event.TeamID, Seq: event.Seq}
		if !slices.Contains(mentionedBy(event), about.userID) {
			added.ReplaceKey = replaceKey(event)
		}
		if err := tx.AddNotification(added); err != nil {
			return err
		}
		recipients[recipient{event.TeamID, about.userID}] = true
	}
	for to := range recipients {
		if err := tx.TrimNotifications(to.teamID, to.userID, maxNotificationsInTeam); err != nil {
			return err
		}
	}
	return nil
}

// replaceKey lets only the latest state and update of a challenge, and verdict on a finding, be unread.
func replaceKey(event model.Event) string {
	switch event.Type {
	case model.EventChallengeMoved, model.EventChallengeUpdated:
		return fmt.Sprintf("%s %s", event.Type, *event.ChallengeID)
	case model.EventFindingJudged:
		return fmt.Sprintf("%s %s %v", event.Type, *event.ChallengeID, event.Data["finding"])
	}
	return ""
}

// topic is what a user gets one notification about: a challenge or an announcement.
// The subject is empty for all the challenges that a sync added, and the type of the event for its announcements.
type topic struct{ userID, subject string }

func eventsToNotify(tx *store.Tx) (map[topic]model.Event, error) {
	participants, err := participantsToNotify(tx)
	if err != nil {
		return nil, err
	}
	chosen := map[topic]model.Event{}
	for _, event := range tx.AddedEvents() {
		if event.Silent {
			continue
		}
		recipients, err := recipientsOf(tx, event, participants)
		if err != nil {
			return nil, err
		}
		about := topic{subject: subjectOf(event)}
		for _, about.userID = range recipients {
			isOwnAct := event.Actor.User.ID == about.userID && event.Actor.Client == nil
			// The judgment of a flag says more to its author than the move that it causes.
			if !isOwnAct && chosen[about].Type != model.EventFlagJudged {
				chosen[about] = event
			}
		}
	}
	return chosen, nil
}

// subjectOf names one announcement, whose events are one for each of its challenges.
func subjectOf(event model.Event) string {
	switch {
	case event.Type == model.EventAnnouncementAdded:
		return event.Data["announcement"].(string)
	case event.Type == model.EventAnnouncementsImported:
		return string(event.Type)
	case event.ChallengeID != nil:
		return *event.ChallengeID
	}
	return ""
}

// participantsToNotify reads the participants of all challenges at once, because a sync can change hundreds.
func participantsToNotify(tx *store.Tx) (map[string][]string, error) {
	var challengeIDs []string
	for _, event := range tx.AddedEvents() {
		if concernsParticipants(event) {
			challengeIDs = append(challengeIDs, *event.ChallengeID)
		}
	}
	if len(challengeIDs) == 0 {
		return nil, nil
	}
	return tx.Participants(challengeIDs)
}

func recipientsOf(tx *store.Tx, event model.Event, participants map[string][]string) ([]string, error) {
	switch event.Type {
	case model.EventChallengesImported, model.EventAnnouncementsImported, model.EventAnnouncementAdded:
		return tx.MemberIDs(event.TeamID)
	case model.EventFlagJudged:
		flag, err := tx.Flag(event.Data["flag"].(string))
		return []string{flag.Actor.User.ID}, err
	case model.EventFindingJudged:
		finding, err := tx.Finding(*event.ChallengeID, event.Data["finding"].(int64))
		return []string{finding.Actor.User.ID}, err
	case model.EventWriteupAuthorChanged:
		// A return to the default names nobody.
		if named, ok := event.Data["user"].(string); ok {
			return []string{named}, nil
		}
	}
	if concernsParticipants(event) {
		return slices.Concat(mentionedBy(event), participants[*event.ChallengeID]), nil
	}
	return mentionedBy(event), nil
}

// mentionedBy returns the IDs of the members that the comment or state note of the event names.
func mentionedBy(event model.Event) []string {
	mentioned, _ := event.Data["mentioned"].([]string)
	return mentioned
}

func concernsParticipants(event model.Event) bool {
	switch event.Type {
	case model.EventChallengeMoved:
		from, to := event.Data["from"].(model.ChallengeState), event.Data["to"].(model.ChallengeState)
		needsPeople := to == model.StateStuck || to == model.StateReview
		return from != to && (needsPeople || isFinished(from) || isFinished(to))
	case model.EventChallengeUpdated:
		changed := event.Data["changed"].(model.EventData)
		return slices.ContainsFunc([]string{"description", "connection", "hints", "files"}, func(field string) bool {
			return changed[field] != nil
		})
	case model.EventHintsUnlocked, model.EventChallengeUnlinked:
		return true
	}
	return false
}
