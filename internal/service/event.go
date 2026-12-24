package service

import (
	"context"
	"reflect"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// TeamEvents returns the events after since, oldest first.
func (s *Service) TeamEvents(
	ctx context.Context, actor Actor, teamID string, since int64, limit int,
) (page model.EventPage, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, viewTeam, teamID); err != nil {
			return err
		}
		if page.Cursor, err = tx.LastSeq(teamID); err != nil {
			return err
		}
		events, err := tx.EventsAfter(teamID, since, limit+1)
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

// cutPage takes one event more than the limit, which tells whether another page follows.
func cutPage(events []model.Event, limit int) (page []model.Event, more bool) {
	if len(events) > limit {
		return events[:limit], true
	}
	return events, false
}

// record runs in the transaction of the change that the event describes.
func record(tx *store.Tx, actor Actor, event model.Event) error {
	event.Actor.User.ID = actor.user.ID
	event.At = time.Now()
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
