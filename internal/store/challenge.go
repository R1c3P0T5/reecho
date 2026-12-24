package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// The first parameter is the time of the transaction, which tells the ended claims from the active ones.
const summaryColumns = `h.id, h.name, h.category, h.points, h.connection, h.state, h.state_since, h.state_note,
	(SELECT json_group_array(u.id ORDER BY u.name)
		FROM assignments a JOIN users u ON u.id = a.user_id WHERE a.challenge_id = h.id),
	(SELECT max(coalesce(ended_at, expires_at)) FROM claims
		WHERE challenge_id = h.id AND (ended_at IS NOT NULL OR expires_at <= ?1)),
	(SELECT at FROM events WHERE challenge_id = h.id ORDER BY seq DESC LIMIT 1)`

func (t *Tx) CreateChallenge(c model.Challenge) (id string, err error) {
	id = newID()
	return id, t.exec(`INSERT INTO challenges
		(id, competition_id, name, category, points, connection, state, state_since, state_note, version, description)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, c.CompetitionID, c.Name, c.Category, c.Points, c.Connection,
		c.State, c.StateSince.Unix(), c.StateNote, c.Version, c.Description)
}

func (t *Tx) UpdateChallenge(c model.Challenge) error {
	return t.exec(`UPDATE challenges
		SET name = ?, category = ?, points = ?, connection = ?, version = ?, description = ? WHERE id = ?`,
		c.Name, c.Category, c.Points, c.Connection, c.Version, c.Description, c.ID)
}

func (t *Tx) SetChallengeState(challengeID string, state model.ChallengeState, since time.Time, note string) error {
	return t.exec("UPDATE challenges SET state = ?, state_since = ?, state_note = ? WHERE id = ?",
		state, since.Unix(), note, challengeID)
}

func (t *Tx) DeleteChallenge(challengeID string) error {
	return t.exec("DELETE FROM challenges WHERE id = ?", challengeID)
}

// AddRevision copies the challenge as it is now.
func (t *Tx) AddRevision(challengeID string, changed []string, editor model.Actor, at time.Time) error {
	encoded, err := json.Marshal(changed)
	if err != nil {
		return err
	}
	return t.exec(`INSERT INTO challenge_revisions
		(challenge_id, version, name, category, description, connection, changed, user_id, agent_id, at)
		SELECT id, version, name, category, description, connection, ?, ?, ?, ? FROM challenges WHERE id = ?`,
		string(encoded), editor.User.ID, editor.AgentID(), at.Unix(), challengeID)
}

// Challenge returns the challenge with all its findings, comments and flags, without the text of the flags.
func (t *Tx) Challenge(challengeID string) (challenge model.Challenge, err error) {
	if challenge, err = t.ChallengeWithoutFindings(challengeID); err != nil {
		return challenge, err
	}
	if challenge.Findings, err = t.findings(challengeID, everyBody); err != nil {
		return challenge, err
	}
	if challenge.Flags, err = t.Flags(challengeID); err != nil {
		return challenge, err
	}
	comments, err := t.comments(challengeID, everyComment)
	challenge.Comments = []model.Comment{}
	for _, comment := range comments {
		discussion := &challenge.Comments
		if comment.Finding != nil {
			discussion = &challenge.Findings[*comment.Finding-1].Comments
		}
		*discussion = append(*discussion, comment)
	}
	return challenge, err
}

// ChallengeWithoutFindings leaves out the comments and flags too, which an authorization has no use for.
func (t *Tx) ChallengeWithoutFindings(challengeID string) (challenge model.Challenge, err error) {
	var updatedAt int64
	err = scanSummary(t.row(`SELECT `+summaryColumns+`, c.team_id, c.id, h.description, h.version, r.at
		FROM challenges h
		JOIN competitions c ON c.id = h.competition_id
		JOIN challenge_revisions r ON r.challenge_id = h.id AND r.version = h.version
		WHERE h.id = ?2`, t.now.Unix(), challengeID), &challenge.ChallengeSummary,
		&challenge.TeamID, &challenge.CompetitionID, &challenge.Description, &challenge.Version, &updatedAt)
	if err != nil {
		return challenge, err
	}
	challenge.UpdatedAt = time.Unix(updatedAt, 0).UTC()
	challenge.Claims, err = t.Claims(challengeID)
	return challenge, err
}

func (t *Tx) Challenges(competitionID string) ([]model.BoardChallenge, error) {
	challenges, err := list(t, func(row scanner, challenge *model.BoardChallenge) error {
		return scanSummary(row, &challenge.ChallengeSummary)
	}, "SELECT "+summaryColumns+` FROM challenges h WHERE h.competition_id = ?2
		ORDER BY h.category COLLATE NOCASE, h.name COLLATE NOCASE, h.id`, t.now.Unix(), competitionID)
	if err != nil {
		return nil, err
	}
	claims, err := t.ActiveClaims(competitionID)
	if err != nil {
		return nil, err
	}
	byID := map[string]*model.BoardChallenge{}
	for i := range challenges {
		challenges[i].Claims = []model.Claim{}
		byID[challenges[i].ID] = &challenges[i]
	}
	for _, claim := range claims {
		byID[claim.ChallengeID].Claims = append(byID[claim.ChallengeID].Claims, claim)
	}
	if err := t.countFindings(competitionID, byID); err != nil {
		return nil, err
	}
	return challenges, t.countFlags(competitionID, byID)
}

func scanSummary(row scanner, c *model.ChallengeSummary, more ...any) error {
	var stateSince, lastChangeAt int64
	var lastClaimEndedAt *int64
	var assignees []byte
	err := row.Scan(append([]any{
		&c.ID, &c.Name, &c.Category, &c.Points, &c.Connection,
		&c.State, &stateSince, &c.StateNote, &assignees, &lastClaimEndedAt, &lastChangeAt,
	}, more...)...)
	if err != nil {
		return err
	}
	if lastClaimEndedAt != nil {
		c.LastClaimEndedAt = new(time.Unix(*lastClaimEndedAt, 0).UTC())
	}
	c.StateSince, c.LastChangeAt = time.Unix(stateSince, 0).UTC(), time.Unix(lastChangeAt, 0).UTC()
	return json.Unmarshal(assignees, &c.Assignees)
}
