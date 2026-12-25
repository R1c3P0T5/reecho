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
		err := row.Scan(&c.ID, &c.ChallengeID, &c.UserID, &c.ClientID, &c.Note, &c.Finding, &c.Minutes,
			&startedAt, &expiresAt, &endedAt, &c.EndReason, &c.Result)
		c.StartedAt, c.ExpiresAt, c.EndedAt = time.Unix(startedAt, 0).UTC(), time.Unix(expiresAt, 0).UTC(), utc(endedAt)
		return err
	}, `SELECT cl.id, cl.challenge_id, cl.user_id, cl.agent_id, cl.note, cl.finding, cl.minutes, cl.started_at, cl.expires_at,
		iif(cl.ended_at IS NULL AND cl.expires_at <= ?3, cl.expires_at, cl.ended_at),
		iif(cl.ended_at IS NULL AND cl.expires_at <= ?3, 'expired', cl.end_reason), cl.result
		`+claimRecords+"ORDER BY cl.started_at, cl.rowid", competitionID, from.Unix(), t.now.Unix())
}

// ClaimActors returns the members of the team, its clients that can write, and the actors of the claims that ClaimRecords returns.
func (t *Tx) ClaimActors(teamID, competitionID string, from time.Time) ([]model.ClaimActor, error) {
	return list(t, func(row scanner, a *model.ClaimActor) error {
		var lastEventAt *int64
		err := row.Scan(&a.Actor.User.ID, &a.Actor.User.Name, clientColumn{&a.Actor}, &lastEventAt)
		a.LastEventAt = utc(lastEventAt)
		return err
	}, `SELECT u.id, u.name, `+clientOf("a")+`, (
			SELECT e.at FROM events e
			WHERE e.competition_id = ?1 AND e.user_id = a.user_id AND e.agent_id IS a.agent_id AND e.type <> 'claim_expired'
			ORDER BY e.seq DESC LIMIT 1
		) FROM (
			SELECT user_id, NULL AS agent_id FROM memberships WHERE team_id = ?3
			UNION SELECT user_id, id FROM agents
				WHERE team_id = ?3 AND NOT read_only AND revoked_at IS NULL AND coalesce(expires_at > ?4, TRUE)
					AND coalesce(competition_id = ?1, TRUE)
			UNION SELECT cl.user_id, cl.agent_id `+claimRecords+`
		) a JOIN users u ON u.id = a.user_id
		ORDER BY u.name COLLATE NOCASE, u.id, a.agent_id`, competitionID, from.Unix(), teamID, t.now.Unix())
}

func utc(seconds *int64) *time.Time {
	if seconds == nil {
		return nil
	}
	return new(time.Unix(*seconds, 0).UTC())
}
