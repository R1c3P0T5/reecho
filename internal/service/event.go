package service

import (
	"context"
	"math"
	"reflect"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// TeamEvents returns the events after since, oldest first, of every challenge when challengeID is empty.
// A client limited to a competition also reads those of the team that belong to no competition.
func (s *Service) TeamEvents(
	ctx context.Context, actor Actor, teamID, challengeID string, since int64, limit int,
) (page model.EventPage, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, viewTeam, teamID); err != nil {
			return err
		}
		if page.Cursor, err = tx.LastSeq(teamID); err != nil {
			return err
		}
		var events []model.Event
		if challengeID == "" {
			events, err = tx.EventsAfter(teamID, actor.competitionScope(), since, limit+1)
		} else {
			events, err = tx.ChallengeEventsAfter(teamID, challengeID, actor.competitionScope(), since, limit+1)
		}
		if err != nil {
			return err
		}
		page.Events, page.More = cutPage(events, limit)
		if page.More {
			page.Cursor = page.Events[limit-1].Seq
		}
		return nil
	})
	return page, err
}

// ChallengeEvents returns the events before the seq, newest first, or the newest when before is 0.
func (s *Service) ChallengeEvents(
	ctx context.Context, actor Actor, challengeID string, before int64, limit int,
) (events []model.Event, more bool, err error) {
	if before == 0 {
		before = math.MaxInt64
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		found, err := tx.ChallengeEventsBefore(challengeID, before, limit+1)
		events, more = cutPage(found, limit)
		return err
	})
	return events, more, err
}

// cutPage takes one item more than the limit, which tells whether another page follows.
func cutPage[T any](items []T, limit int) (page []T, more bool) {
	if len(items) > limit {
		return items[:limit], true
	}
	return items, false
}

// record runs in the transaction of the change that the event describes.
func record(tx *store.Tx, actor Actor, event model.Event) error {
	event.Actor = actor.author()
	event.At = tx.Now()
	return tx.AddEvent(event)
}

func recordTeam(tx *store.Tx, actor Actor, teamID string, changed model.EventData) error {
	return record(tx, actor, model.Event{
		TeamID: teamID, Type: model.EventTeamChanged, Data: model.EventData{"changed": changed},
	})
}

func recordMember(tx *store.Tx, actor Actor, teamID string, data model.EventData) error {
	return record(tx, actor, model.Event{TeamID: teamID, Type: model.EventMemberChanged, Data: data})
}

func recordChallenge(
	tx *store.Tx, actor Actor, challenge model.Challenge, change model.EventType, data model.EventData,
) error {
	return record(tx, actor, model.Event{
		TeamID:        challenge.TeamID,
		Type:          change,
		CompetitionID: &challenge.CompetitionID,
		ChallengeID:   &challenge.ID,
		Data:          data,
	})
}

func recordDeletedChallenge(tx *store.Tx, actor Actor, challenge model.Challenge) error {
	return recordChallenge(tx, actor, challenge, model.EventChallengeDeleted, model.EventData{"name": challenge.Name})
}

func recordCompetition(tx *store.Tx, actor Actor, competition model.Competition, data model.EventData) error {
	return record(tx, actor, model.Event{
		TeamID:        competition.TeamID,
		Type:          model.EventCompetitionChanged,
		CompetitionID: &competition.ID,
		Data:          data,
	})
}

type fieldChange struct {
	name     string
	from, to any
}

func changedFields(fields []fieldChange) model.EventData {
	changed := model.EventData{}
	for _, field := range fields {
		if !reflect.DeepEqual(field.from, field.to) {
			changed[field.name] = model.EventData{"from": field.from, "to": field.to}
		}
	}
	return changed
}
