package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// The first parameter is the time of the transaction, which ends a claim past its time that no write has ended yet.
var selectClaims = `SELECT cl.id, c.team_id, c.id, cl.challenge_id, u.id, u.name, ` + clientOf("cl") + `,
	cl.note, cl.finding, cl.minutes, cl.started_at, cl.expires_at,
	iif(cl.ended_at IS NULL AND cl.expires_at <= ?1, cl.expires_at, cl.ended_at),
	iif(cl.ended_at IS NULL AND cl.expires_at <= ?1, 'expired', cl.end_reason), cl.result, cl.own_minutes
	FROM claims cl
	JOIN users u ON u.id = cl.user_id
	JOIN challenges h ON h.id = cl.challenge_id
	JOIN competitions c ON c.id = h.competition_id `

func (t *Tx) CreateClaim(c model.Claim) (id string, err error) {
	id = newID()
	return id, t.exec(`INSERT INTO claims
		(id, challenge_id, user_id, agent_id, note, finding, minutes, own_minutes, started_at, expires_at, result)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '')`,
		id, c.ChallengeID, c.Actor.User.ID, c.Actor.ClientID(), c.Note, c.Finding, c.Minutes, c.OwnMinutes,
		c.StartedAt.Unix(), c.ExpiresAt.Unix())
}

func (t *Tx) UpdateClaim(c model.Claim) error {
	return t.exec("UPDATE claims SET note = ?, finding = ?, minutes = ?, own_minutes = ?, expires_at = ? WHERE id = ?",
		c.Note, c.Finding, c.Minutes, c.OwnMinutes, c.ExpiresAt.Unix(), c.ID)
}

// The minutes that a renewed claim on the challenge ?2 takes.
const renewedMinutes = `iif(own_minutes, minutes, (SELECT te.claim_minutes FROM teams te
	JOIN competitions c ON c.team_id = te.id JOIN challenges h ON h.competition_id = c.id WHERE h.id = ?2))`

// RestartClaim gives the active claim of the actor on the challenge its time again.
func (t *Tx) RestartClaim(challengeID string, actor model.Actor) error {
	return t.exec(`UPDATE claims SET minutes = `+renewedMinutes+`, expires_at = ?1 + 60 * `+renewedMinutes+`
		WHERE challenge_id = ?2 AND user_id = ?3 AND agent_id IS ?4 AND ended_at IS NULL AND expires_at > ?1`,
		t.now.Unix(), challengeID, actor.User.ID, actor.ClientID())
}

func (t *Tx) EndClaim(claimID string, at time.Time, reason model.ClaimEndReason) error {
	return t.exec("UPDATE claims SET ended_at = ?, end_reason = ? WHERE id = ?", at.Unix(), reason, claimID)
}

func (t *Tx) SetClaimResult(claimID, result string) error {
	return t.exec("UPDATE claims SET result = ? WHERE id = ?", result, claimID)
}

// EndClaims ends the active claims on the challenge.
func (t *Tx) EndClaims(challengeID string, reason model.ClaimEndReason) error {
	return t.exec(`UPDATE claims SET ended_at = ?1, end_reason = ?2
		WHERE challenge_id = ?3 AND ended_at IS NULL AND expires_at > ?1`, t.now.Unix(), reason, challengeID)
}

// EndClaimsOfUser ends the active claims of the user and their clients in the team.
func (t *Tx) EndClaimsOfUser(teamID, userID string, reason model.ClaimEndReason) error {
	return t.exec(`UPDATE claims SET ended_at = ?1, end_reason = ?2
		WHERE user_id = ?3 AND ended_at IS NULL AND expires_at > ?1 AND challenge_id IN (
			SELECT h.id FROM challenges h JOIN competitions c ON c.id = h.competition_id WHERE c.team_id = ?4)`,
		t.now.Unix(), reason, userID, teamID)
}

// EndClaimsOfClient ends the active claims of the client.
func (t *Tx) EndClaimsOfClient(clientID string, reason model.ClaimEndReason) error {
	return t.exec("UPDATE claims SET ended_at = ?1, end_reason = ?2 WHERE agent_id = ?3 AND ended_at IS NULL AND expires_at > ?1",
		t.now.Unix(), reason, clientID)
}

func (t *Tx) Claim(claimID string) (claim model.Claim, err error) {
	err = scanClaim(t.row(selectClaims+"WHERE cl.id = ?2", t.now.Unix(), claimID), &claim)
	return claim, err
}

// Claims returns every claim on the challenge, oldest first.
func (t *Tx) Claims(challengeID string) ([]model.Claim, error) {
	return list(t, scanClaim, selectClaims+"WHERE cl.challenge_id = ?2 ORDER BY cl.started_at, cl.rowid",
		t.now.Unix(), challengeID)
}

func (t *Tx) ActiveClaims(competitionID string) ([]model.Claim, error) {
	return list(t, scanClaim, selectClaims+`WHERE h.competition_id = ?2 AND cl.ended_at IS NULL AND cl.expires_at > ?1
		ORDER BY cl.started_at, cl.rowid`, t.now.Unix(), competitionID)
}

// ActiveTeamClaims returns the claims of every competition of the team, the one that expires first at the start.
func (t *Tx) ActiveTeamClaims(teamID string) ([]model.TeamClaim, error) {
	return list(t, func(row scanner, c *model.TeamClaim) error {
		var expiresAt int64
		err := row.Scan(&c.Competition, &c.Challenge.ID, &c.Challenge.Name,
			&c.Actor.User.ID, &c.Actor.User.Name, clientColumn{&c.Actor}, &expiresAt)
		c.ExpiresAt = time.Unix(expiresAt, 0).UTC()
		return err
	}, `SELECT c.id, h.id, h.name, u.id, u.name, `+clientOf("cl")+`, cl.expires_at
		FROM claims cl
		JOIN users u ON u.id = cl.user_id
		JOIN challenges h ON h.id = cl.challenge_id
		JOIN competitions c ON c.id = h.competition_id
		WHERE c.team_id = ?2 AND c.deleted_at IS NULL AND cl.ended_at IS NULL AND cl.expires_at > ?1
		ORDER BY cl.expires_at, cl.rowid`, t.now.Unix(), teamID)
}

// setLastWorkers leaves a challenge with an active claim without one.
func (t *Tx) setLastWorkers(competitionID string, challenges map[string]*model.BoardChallenge) error {
	// SQLite takes the other columns of a group from the row that has the max().
	last, err := list(t, func(row scanner, c *model.BoardChallenge) error {
		var endedAt int64
		c.LastWorker = &model.LastWorker{}
		actor := &c.LastWorker.Actor
		err := row.Scan(&c.ID, &actor.User.ID, &actor.User.Name, clientColumn{actor}, &endedAt)
		c.LastWorker.EndedAt = time.Unix(endedAt, 0).UTC()
		return err
	}, `SELECT cl.challenge_id, u.id, u.name, `+clientOf("cl")+`, max(coalesce(cl.ended_at, cl.expires_at))
		FROM challenges h
		JOIN claims cl ON cl.challenge_id = h.id
		JOIN users u ON u.id = cl.user_id
		WHERE h.competition_id = ?
		GROUP BY cl.challenge_id`, competitionID)
	if err != nil {
		return err
	}
	for _, c := range last {
		if challenge := challenges[c.ID]; len(challenge.Claims) == 0 {
			challenge.LastWorker = c.LastWorker
		}
	}
	return nil
}

func (t *Tx) setExpiredClaimants(competitionID string, challenges map[string]*model.BoardChallenge) error {
	// A running claim ends later than any other, and the other columns come from the row that has the max().
	_, err := list(t, func(row scanner, _ *struct{}) error {
		var challengeID, userID string
		if err := row.Scan(&challengeID, &userID); err != nil {
			return err
		}
		challenges[challengeID].ExpiredClaimants = append(challenges[challengeID].ExpiredClaimants, userID)
		return nil
	}, `SELECT challenge_id, user_id FROM (
			SELECT cl.challenge_id, cl.user_id, cl.ended_at, cl.expires_at, cl.end_reason,
				max(coalesce(cl.ended_at, cl.expires_at))
			FROM challenges h
			JOIN claims cl ON cl.challenge_id = h.id
			WHERE h.competition_id = ?2
			GROUP BY cl.challenge_id, cl.user_id)
		WHERE end_reason = 'expired' OR (ended_at IS NULL AND expires_at <= ?1)`, t.now.Unix(), competitionID)
	return err
}

// ExpiredClaims returns the claims past their time that no write has ended yet, longest expired first.
func (t *Tx) ExpiredClaims(limit int) ([]model.Claim, error) {
	return list(t, scanClaim, selectClaims+`WHERE cl.ended_at IS NULL AND cl.expires_at <= ?1 AND c.id IN `+liveCompetitions+`
		ORDER BY cl.expires_at, cl.rowid LIMIT ?2`, t.now.Unix(), limit)
}

func (t *Tx) ExpiredClaimsOn(challengeID string) ([]model.Claim, error) {
	return list(t, scanClaim, selectClaims+`WHERE cl.challenge_id = ?2 AND cl.ended_at IS NULL AND cl.expires_at <= ?1
		ORDER BY cl.expires_at, cl.rowid`, t.now.Unix(), challengeID)
}

// ClaimsOfChallenges returns every claim of each challenge, oldest first.
func (t *Tx) ClaimsOfChallenges(challengeIDs []string) (map[string][]model.Claim, error) {
	encoded, err := json.Marshal(challengeIDs)
	if err != nil {
		return nil, err
	}
	claims, err := list(t, scanClaim,
		selectClaims+"WHERE cl.challenge_id IN (SELECT value FROM json_each(?2)) ORDER BY cl.started_at, cl.rowid",
		t.now.Unix(), string(encoded))
	byChallenge := map[string][]model.Claim{}
	for _, claim := range claims {
		byChallenge[claim.ChallengeID] = append(byChallenge[claim.ChallengeID], claim)
	}
	return byChallenge, err
}

func scanClaim(row scanner, c *model.Claim) error {
	var startedAt, expiresAt int64
	var endedAt *int64
	err := row.Scan(&c.ID, &c.TeamID, &c.CompetitionID, &c.ChallengeID,
		&c.Actor.User.ID, &c.Actor.User.Name, clientColumn{&c.Actor}, &c.Note, &c.Finding, &c.Minutes, &startedAt, &expiresAt, &endedAt, &c.EndReason, &c.Result, &c.OwnMinutes)
	if err != nil {
		return err
	}
	c.StartedAt, c.ExpiresAt = time.Unix(startedAt, 0).UTC(), time.Unix(expiresAt, 0).UTC()
	if endedAt != nil {
		c.EndedAt = new(time.Unix(*endedAt, 0).UTC())
	}
	return nil
}
