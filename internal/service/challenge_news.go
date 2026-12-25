package service

import (
	"context"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// newsTypes are the events that can change what a client does next on the challenge.
var newsTypes = []model.EventType{
	model.EventChallengeUpdated, model.EventChallengeMoved, model.EventHintsUnlocked, model.EventAttachmentAdded,
	model.EventAttachmentDeleted, model.EventAttachmentRestored, model.EventFindingAdded, model.EventFindingEdited,
	model.EventFindingJudged, model.EventVerdictUndone,
	model.EventCommented, model.EventFlagJudged,
	model.EventAnnouncementAdded, model.EventAnnouncementEdited, model.EventAnnouncementDeleted,
}

// ChallengeNews returns at most limit events of what others did on the challenge that the client has not received.
// There are no events before the first EventsReceived for the challenge.
func (s *Service) ChallengeNews(
	ctx context.Context, actor Actor, challengeID string, limit int,
) (news model.ChallengeNews, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, actor, viewTeam, challengeID)
		if err != nil {
			return err
		}
		news.State = challenge.State
		if news.Until, err = tx.LastSeq(challenge.TeamID); err != nil || actor.apiToken == nil {
			return err
		}
		since, known := s.seen.of(actor.apiToken.ID, challengeID)
		if !known || since >= news.Until {
			return nil
		}
		news.Since = since
		news.Total, err = tx.CountUnseenEvents(challengeID, actor.apiToken.ID, since, newsTypes)
		if err != nil || news.Total == 0 {
			return err
		}
		news.Events, err = tx.UnseenEvents(challengeID, actor.apiToken.ID, since, newsTypes, limit)
		return err
	})
	return news, err
}

// EventsReceived records that the client has the events after since, up to until.
// They are those of every challenge when challengeID is empty.
func (s *Service) EventsReceived(actor Actor, challengeID string, since, until int64) {
	switch {
	case actor.apiToken == nil:
	case challengeID == "":
		s.seen.advanceAll(actor.apiToken.ID, since, until)
	default:
		s.seen.advance(actor.apiToken.ID, challengeID, since, until)
	}
}
