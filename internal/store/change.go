package store

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// EventTime returns the time of the last event of the team up to the seq, nil when there is none.
func (t *Tx) EventTime(teamID string, seq int64) (*time.Time, error) {
	var at *int64
	err := t.row("SELECT max(at) FROM (SELECT at FROM events WHERE team_id = ? AND seq <= ? ORDER BY seq DESC LIMIT 1)",
		teamID, seq).Scan(&at)
	return utc(at), err
}

// ChangedChallenges returns the challenges of the competition with events after the seq, latest change first.
func (t *Tx) ChangedChallenges(teamID, competitionID string, since int64) ([]model.ChallengeChanges, error) {
	states, err := t.challengeStates(competitionID)
	if err != nil {
		return nil, err
	}
	changes, err := t.countEvents(teamID, competitionID, since)
	if err != nil {
		return nil, err
	}
	var seqs []int64
	for challengeID, change := range changes {
		// The events of a deleted challenge stay.
		if _, ok := states[challengeID]; ok {
			seqs = append(seqs, change.lastSeq, change.firstMoveSeq)
		}
	}
	encoded, err := json.Marshal(seqs)
	if err != nil {
		return nil, err
	}
	events, err := list(t, scanEvent, selectEvents+`WHERE e.team_id = ? AND e.seq IN (SELECT value FROM json_each(?))
		ORDER BY e.seq DESC`, teamID, string(encoded))
	if err != nil {
		return nil, err
	}

	for _, event := range events {
		// The first move since the seq left the state that the challenge had at the seq.
		if from, ok := event.Data["from"].(string); ok && event.Seq == changes[*event.ChallengeID].firstMoveSeq {
			states[*event.ChallengeID] = model.ChallengeState(from)
		}
	}
	challenges := []model.ChallengeChanges{}
	for _, event := range events {
		change := changes[*event.ChallengeID]
		if event.Seq != change.lastSeq {
			continue
		}
		challenge := model.ChallengeChanges{ID: *event.ChallengeID, Counts: change.counts, LastEvent: event}
		if change.counts[model.EventChallengeAdded] == 0 {
			challenge.FromState = new(states[challenge.ID])
		}
		challenges = append(challenges, challenge)
	}
	return challenges, nil
}

type eventCounts struct {
	counts                map[model.EventType]int
	lastSeq, firstMoveSeq int64
}

// countEvents leaves out a verdict that was undone after the seq, and counts in Go because GROUP BY takes twice as long.
func (t *Tx) countEvents(teamID, competitionID string, since int64) (map[string]*eventCounts, error) {
	rows, err := t.tx.QueryContext(t.ctx, `SELECT challenge_id, type, seq, iif(type = 'verdict_undone', data ->> 'judged', 0) FROM events
		WHERE team_id = ? AND seq > ? AND competition_id = ? AND challenge_id IS NOT NULL ORDER BY seq`,
		teamID, since, competitionID)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	changes := map[string]*eventCounts{}
	for rows.Next() {
		// RawBytes saves two allocations for each event.
		var challengeID, change sql.RawBytes
		var seq, undoneSeq int64
		if err := rows.Scan(&challengeID, &change, &seq, &undoneSeq); err != nil {
			return nil, err
		}
		of := changes[string(challengeID)]
		if of == nil {
			of = &eventCounts{counts: map[model.EventType]int{}}
			changes[string(challengeID)] = of
		}
		of.counts[model.EventType(change)]++
		if undoneSeq > since {
			if of.counts[model.EventFindingJudged]--; of.counts[model.EventFindingJudged] == 0 {
				delete(of.counts, model.EventFindingJudged)
			}
		}
		of.lastSeq = seq
		if of.firstMoveSeq == 0 && model.EventType(change) == model.EventChallengeMoved {
			of.firstMoveSeq = seq
		}
	}
	return changes, rows.Err()
}

func (t *Tx) challengeStates(competitionID string) (map[string]model.ChallengeState, error) {
	rows, err := t.tx.QueryContext(t.ctx, "SELECT h.id, "+stateColumn+" FROM challenges h WHERE h.competition_id = ?2", t.now.Unix(), competitionID)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	states := map[string]model.ChallengeState{}
	for rows.Next() {
		var challengeID string
		var state model.ChallengeState
		if err := rows.Scan(&challengeID, &state); err != nil {
			return nil, err
		}
		states[challengeID] = state
	}
	return states, rows.Err()
}
