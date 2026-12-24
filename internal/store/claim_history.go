package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// The history of a competition is its claims that ran after the time of the second parameter.
const claimRecords = `FROM claims cl JOIN challenges h ON h.id = cl.challenge_id
	WHERE h.competition_id = ?1 AND coalesce(cl.ended_at, cl.expires_at) > ?2 `

func (t *Tx) ClaimRecords(competitionID string, from time.Time) ([]model.ClaimRecord, error) {
	return list(t, func(row scanner, c *model.ClaimRecord) error {
		var startedAt, expiresAt int64
		var endedAt *int64
		err := row.Scan(&c.ID, &c.ChallengeID, &c.UserID, &c.Note, &c.Finding, &c.Minutes,
			&startedAt, &expiresAt, &endedAt, &c.EndReason, &c.Result)
		c.StartedAt, c.ExpiresAt, c.EndedAt = time.Unix(startedAt, 0).UTC(), time.Unix(expiresAt, 0).UTC(), utc(endedAt)
		return err
	}, `SELECT cl.id, cl.challenge_id, cl.user_id, cl.note, cl.finding, cl.minutes, cl.started_at, cl.expires_at,
		iif(cl.ended_at IS NULL AND cl.expires_at <= ?3, cl.expires_at, cl.ended_at),
		iif(cl.ended_at IS NULL AND cl.expires_at <= ?3, 'expired', cl.end_reason), cl.result
		`+claimRecords+"ORDER BY cl.started_at, cl.rowid", competitionID, from.Unix(), t.now.Unix())
}

// ClaimActors returns the members of the team and the users of the claims that ClaimRecords returns.
func (t *Tx) ClaimActors(teamID, competitionID string, from time.Time) ([]model.ClaimActor, error) {
	actors, err := list(t, func(row scanner, a *model.ClaimActor) error {
		return row.Scan(&a.Actor.User.ID, &a.Actor.User.Name)
	}, `SELECT u.id, u.name FROM users u
		WHERE u.id IN (SELECT user_id FROM memberships WHERE team_id = ?3)
			OR u.id IN (SELECT cl.user_id `+claimRecords+`)
		ORDER BY u.name COLLATE NOCASE, u.id`, competitionID, from.Unix(), teamID)
	if err != nil {
		return nil, err
	}
	return actors, t.setLastEvents(actors, teamID, competitionID)
}

// setLastEvents reads back from the newest event, since no index leads to the last one of a user; an expiry is not theirs.
func (t *Tx) setLastEvents(actors []model.ClaimActor, teamID, competitionID string) error {
	missing := map[string]*model.ClaimActor{}
	for i := range actors {
		missing[actors[i].Actor.User.ID] = &actors[i]
	}
	rows, err := t.tx.QueryContext(t.ctx, `SELECT user_id, at FROM events
		WHERE team_id = ? AND competition_id = ? AND type <> 'claim_expired' ORDER BY seq DESC`, teamID, competitionID)
	if err != nil {
		return err
	}
	defer func() { _ = rows.Close() }()
	for len(missing) > 0 && rows.Next() {
		var userID string
		var at int64
		if err := rows.Scan(&userID, &at); err != nil {
			return err
		}
		if actor, ok := missing[userID]; ok {
			actor.LastEventAt = utc(&at)
			delete(missing, userID)
		}
	}
	return rows.Err()
}

func utc(seconds *int64) *time.Time {
	if seconds == nil {
		return nil
	}
	return new(time.Unix(*seconds, 0).UTC())
}
