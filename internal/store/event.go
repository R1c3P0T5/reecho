package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var eventColumns = `e.seq, e.type, e.competition_id, e.challenge_id,
	coalesce(u.id, ''), coalesce(u.name, ''), ` + clientOf("e") + `, coalesce(e.system, ''), e.data, e.at, f.number, f.title, ` + closeReason + `, ` + verdictNote + `, m.note, m.result`

const fromEvents = `
	FROM events e
	LEFT JOIN users u ON u.id = e.user_id
	LEFT JOIN findings f ON f.challenge_id = e.challenge_id AND f.number = e.data ->> 'finding'
	LEFT JOIN claims m ON m.id = e.data ->> 'claim' `

var selectEvents = "SELECT " + eventColumns + fromEvents

// AddEvent gives the event the next seq of its team.
func (t *Tx) AddEvent(e model.Event) error {
	data, err := json.Marshal(e.Data)
	if err != nil {
		return err
	}
	err = t.row(`INSERT INTO events
		(team_id, seq, type, competition_id, challenge_id, user_id, agent_id, system, data, at)
		VALUES (?1, (SELECT coalesce(max(seq), 0) + 1 FROM events WHERE team_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
		RETURNING seq`,
		e.TeamID, e.Type, e.CompetitionID, e.ChallengeID,
		textOrNull(e.Actor.User.ID), e.Actor.ClientID(), textOrNull(string(e.Actor.System)), string(data), e.At.Unix()).
		Scan(&e.Seq)
	if err != nil {
		return err
	}
	t.addedEvents = append(t.addedEvents, e)
	return nil
}

// AddedEvents returns those that this transaction has added so far, oldest first.
func (t *Tx) AddedEvents() []model.Event { return t.addedEvents }

// LastSeq is 0 for a team without events.
func (t *Tx) LastSeq(teamID string) (seq int64, err error) {
	err = t.row("SELECT coalesce(max(seq), 0) FROM events WHERE team_id = ?", teamID).Scan(&seq)
	return seq, err
}

// The events of a competition that is deleted or gone are not read, except the record of what happened to it
// and to the API tokens of the team, which a revocation can add while the competition is deleted.
const ofLiveCompetition = "AND (e.competition_id IS NULL " +
	"OR e.type IN ('competition_changed', 'token_added', 'token_revoked') " +
	"OR e.competition_id IN (SELECT id FROM competitions WHERE deleted_at IS NULL)) "

// inScope takes the competition that limits the reader twice, or nil twice.
const inScope = "AND (? IS NULL OR e.competition_id IS NULL OR e.competition_id = ?) "

func (t *Tx) EventsAfter(teamID string, scope *string, seq int64, limit int) ([]model.Event, error) {
	return list(t, scanEvent, selectEvents+"WHERE e.team_id = ? AND e.seq > ? "+inScope+ofLiveCompetition+"ORDER BY e.seq LIMIT ?",
		teamID, seq, scope, scope, limit)
}

// The unary plus keeps SQLite from reading the whole log of the team through the primary key.
func (t *Tx) ChallengeEventsAfter(
	teamID, challengeID string, scope *string, seq int64, limit int,
) ([]model.Event, error) {
	return list(t, scanEvent, selectEvents+"WHERE +e.team_id = ? AND e.challenge_id = ? AND e.seq > ? "+inScope+
		ofLiveCompetition+"ORDER BY e.seq LIMIT ?", teamID, challengeID, seq, scope, scope, limit)
}

// isUnseen takes the challenge, the last seq that the client received, the client and the types as a JSON array.
const isUnseen = `WHERE e.challenge_id = ? AND e.seq > ? AND e.agent_id IS NOT ?
	AND e.type IN (SELECT value FROM json_each(?)) `

// UnseenEvents returns the oldest events of the types after the seq that the client did not cause itself.
func (t *Tx) UnseenEvents(
	challengeID, clientID string, seq int64, types []model.EventType, limit int,
) ([]model.Event, error) {
	encoded, err := json.Marshal(types)
	if err != nil {
		return nil, err
	}
	return list(t, scanEvent, selectEvents+isUnseen+"ORDER BY e.seq LIMIT ?",
		challengeID, seq, clientID, string(encoded), limit)
}

func (t *Tx) CountUnseenEvents(
	challengeID, clientID string, seq int64, types []model.EventType,
) (count int, err error) {
	encoded, err := json.Marshal(types)
	if err != nil {
		return 0, err
	}
	err = t.row("SELECT count(*) FROM events e "+isUnseen, challengeID, seq, clientID, string(encoded)).Scan(&count)
	return count, err
}

func (t *Tx) ChallengeEventsBefore(challengeID string, seq int64, limit int) ([]model.Event, error) {
	return list(t, scanEvent, selectEvents+"WHERE e.challenge_id = ? AND e.seq < ? ORDER BY e.seq DESC LIMIT ?",
		challengeID, seq, limit)
}

func scanEvent(row scanner, e *model.Event) error { return scanEventAnd(row, e) }

// scanEventAnd takes the destinations of the columns that follow eventColumns.
func scanEventAnd(row scanner, e *model.Event, more ...any) error {
	var data []byte
	var at int64
	var finding *int64
	var title *string
	var closeReason *model.CloseReason
	var note *string
	err := row.Scan(append([]any{
		&e.Seq, &e.Type, &e.CompetitionID, &e.ChallengeID,
		&e.Actor.User.ID, &e.Actor.User.Name,
		clientColumn{&e.Actor},
		&e.Actor.System, &data, &at,
		&finding, &title, &closeReason, &note, &e.ClaimNote, &e.ClaimResult,
	}, more...)...)
	if err != nil {
		return err
	}
	e.At = time.Unix(at, 0).UTC()
	if finding != nil {
		e.Finding = &model.FindingHeadline{FindingTitle: model.FindingTitle{Number: *finding, Title: *title}, CloseReason: closeReason, VerdictNote: note}
	}
	return json.Unmarshal(data, &e.Data)
}

// HasEventsOfUsers reports whether a person has changed the challenge.
func (t *Tx) HasEventsOfUsers(challengeID string) (has bool, err error) {
	// An announcement names a challenge and leaves it as it was.
	err = t.row(`SELECT EXISTS (SELECT 1 FROM events WHERE challenge_id = ? AND user_id IS NOT NULL
		AND type NOT IN (?, ?, ?))`,
		challengeID, model.EventAnnouncementAdded, model.EventAnnouncementEdited, model.EventAnnouncementDeleted).Scan(&has)
	return has, err
}
