package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const summaryColumns = `h.id, h.name, h.category, h.points, h.connection, h.state, h.state_since, h.state_note,
	(SELECT json_group_array(u.id ORDER BY u.name)
		FROM assignments a JOIN users u ON u.id = a.user_id WHERE a.challenge_id = h.id),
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
func (t *Tx) AddRevision(challengeID string, changed []string, userID string, at time.Time) error {
	encoded, err := json.Marshal(changed)
	if err != nil {
		return err
	}
	return t.exec(`INSERT INTO challenge_revisions
		(challenge_id, version, name, category, description, connection, changed, user_id, at)
		SELECT id, version, name, category, description, connection, ?, ?, ? FROM challenges WHERE id = ?`,
		string(encoded), userID, at.Unix(), challengeID)
}

func (t *Tx) Challenge(challengeID string) (challenge model.Challenge, err error) {
	var updatedAt int64
	err = scanSummary(t.row(`SELECT `+summaryColumns+`, c.team_id, c.id, h.description, h.version, r.at
		FROM challenges h
		JOIN competitions c ON c.id = h.competition_id
		JOIN challenge_revisions r ON r.challenge_id = h.id AND r.version = h.version
		WHERE h.id = ?`, challengeID), &challenge.ChallengeSummary,
		&challenge.TeamID, &challenge.CompetitionID, &challenge.Description, &challenge.Version, &updatedAt)
	challenge.UpdatedAt = time.Unix(updatedAt, 0).UTC()
	return challenge, err
}

func (t *Tx) Challenges(competitionID string) ([]model.ChallengeSummary, error) {
	return list(t, func(row scanner, challenge *model.ChallengeSummary) error {
		return scanSummary(row, challenge)
	}, "SELECT "+summaryColumns+` FROM challenges h WHERE h.competition_id = ?
		ORDER BY h.category COLLATE NOCASE, h.name COLLATE NOCASE, h.id`, competitionID)
}

func scanSummary(row scanner, c *model.ChallengeSummary, more ...any) error {
	var stateSince, lastChangeAt int64
	var assignees []byte
	err := row.Scan(append([]any{
		&c.ID, &c.Name, &c.Category, &c.Points, &c.Connection,
		&c.State, &stateSince, &c.StateNote, &assignees, &lastChangeAt,
	}, more...)...)
	if err != nil {
		return err
	}
	c.StateSince, c.LastChangeAt = time.Unix(stateSince, 0).UTC(), time.Unix(lastChangeAt, 0).UTC()
	return json.Unmarshal(assignees, &c.Assignees)
}
