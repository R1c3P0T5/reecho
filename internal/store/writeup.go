package store

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const (
	completionColumns = ", cu.id, cu.name, c.at"
	// joinCompletion gives the mark to the current version only.
	joinCompletion = ` LEFT JOIN writeup_completions c ON c.challenge_id = w.challenge_id
		AND w.version = (SELECT max(version) FROM writeup_versions WHERE challenge_id = w.challenge_id)
		LEFT JOIN users cu ON cu.id = c.user_id `
)

var selectWriteups = `SELECT w.version, w.text, u.id, u.name, ` + clientOf("w") + `, w.at` + completionColumns + `
	FROM writeup_versions w JOIN users u ON u.id = w.user_id` + joinCompletion

// completion scans completionColumns, which are NULL without a mark.
type completion struct {
	userID, name sql.NullString
	at           sql.NullInt64
}

func (c *completion) columns() []any { return []any{&c.userID, &c.name, &c.at} }

func (c *completion) value() *model.WriteupCompletion {
	if !c.userID.Valid {
		return nil
	}
	return &model.WriteupCompletion{
		User: model.UserIdentity{ID: c.userID.String, Name: c.name.String}, At: time.Unix(c.at.Int64, 0).UTC(),
	}
}

// AddWriteupVersion keeps the earlier versions.
func (t *Tx) AddWriteupVersion(challengeID string, version int64, text string, author model.Actor, at time.Time) error {
	return t.exec("INSERT INTO writeup_versions (challenge_id, version, text, user_id, agent_id, at) VALUES (?, ?, ?, ?, ?, ?)",
		challengeID, version, text, author.User.ID, author.ClientID(), at.Unix())
}

// Writeup returns the version of the writeup with the number, or the current one for 0.
func (t *Tx) Writeup(challengeID string, version int64) (writeup model.Writeup, err error) {
	var author model.Actor
	var at int64
	var mark completion
	err = t.row(selectWriteups+"WHERE w.challenge_id = ?1 AND (?2 = 0 OR w.version = ?2) ORDER BY w.version DESC LIMIT 1",
		challengeID, version).
		Scan(append([]any{
			&writeup.Version, &writeup.Text, &author.User.ID, &author.User.Name, clientColumn{&author}, &at,
		}, mark.columns()...)...)
	if err != nil {
		return model.Writeup{}, err
	}
	writeup.Actor, writeup.At = &author, new(time.Unix(at, 0).UTC())
	writeup.Completed = mark.value()
	return writeup, nil
}

// WriteupVersionsBefore returns the versions below the number, newest first, without their texts.
func (t *Tx) WriteupVersionsBefore(challengeID string, number int64, limit int) ([]model.WriteupVersion, error) {
	return list(t, func(row scanner, v *model.WriteupVersion) error {
		var at int64
		err := row.Scan(&v.Version, &v.Actor.User.ID, &v.Actor.User.Name, clientColumn{&v.Actor}, &at)
		v.At = time.Unix(at, 0).UTC()
		return err
	}, `SELECT w.version, u.id, u.name, `+clientOf("w")+`, w.at FROM writeup_versions w JOIN users u ON u.id = w.user_id
		WHERE w.challenge_id = ? AND w.version < ? ORDER BY w.version DESC LIMIT ?`, challengeID, number, limit)
}

// writeupStates selects the current version of each writeup of the challenges that the condition names.
func (t *Tx) writeupStates(condition, id string) (map[string]*model.WriteupState, error) {
	type row struct {
		challengeID string
		state       model.WriteupState
	}
	rows, err := list(t, func(scanned scanner, r *row) error {
		v := &r.state
		var at int64
		var mark completion
		err := scanned.Scan(append([]any{
			&r.challengeID, &v.Version, &v.Actor.User.ID, &v.Actor.User.Name, clientColumn{&v.Actor}, &at, &v.EditedByMember,
		}, mark.columns()...)...)
		v.At, v.Completed = time.Unix(at, 0).UTC(), mark.value()
		return err
	}, `SELECT w.challenge_id, w.version, u.id, u.name, `+clientOf("w")+`, w.at,
			EXISTS (SELECT 1 FROM writeup_versions m WHERE m.challenge_id = w.challenge_id AND m.agent_id IS NULL)`+
		completionColumns+`
		FROM challenges h
		JOIN writeup_versions w ON w.challenge_id = h.id
			AND w.version = (SELECT max(version) FROM writeup_versions WHERE challenge_id = h.id)
		JOIN users u ON u.id = w.user_id`+joinCompletion+`WHERE `+condition, id)
	states := map[string]*model.WriteupState{}
	for _, r := range rows {
		states[r.challengeID] = &r.state
	}
	return states, err
}

// WriteupStatesOfChallenges holds no entry for a challenge without a writeup.
func (t *Tx) WriteupStatesOfChallenges(challengeIDs []string) (map[string]*model.WriteupState, error) {
	encoded, err := json.Marshal(challengeIDs)
	if err != nil {
		return nil, err
	}
	return t.writeupStates("h.id IN (SELECT value FROM json_each(?))", string(encoded))
}

// CurrentWriteups returns the text and time of the current writeup of each challenge that has one.
func (t *Tx) CurrentWriteups(competitionID string) (map[string]model.Writeup, error) {
	type row struct {
		challengeID string
		writeup     model.Writeup
	}
	rows, err := list(t, func(scanned scanner, r *row) error {
		var at int64
		err := scanned.Scan(&r.challengeID, &r.writeup.Text, &at)
		r.writeup.At = new(time.Unix(at, 0).UTC())
		return err
	}, `SELECT w.challenge_id, w.text, w.at FROM challenges h
		JOIN writeup_versions w ON w.challenge_id = h.id
			AND w.version = (SELECT max(version) FROM writeup_versions WHERE challenge_id = h.id)
		WHERE h.competition_id = ?`, competitionID)
	writeups := map[string]model.Writeup{}
	for _, r := range rows {
		writeups[r.challengeID] = r.writeup
	}
	return writeups, err
}

// CompleteWriteup marks a writeup that has no mark.
func (t *Tx) CompleteWriteup(challengeID, userID string, at time.Time) error {
	return t.exec("INSERT INTO writeup_completions (challenge_id, user_id, at) VALUES (?, ?, ?)",
		challengeID, userID, at.Unix())
}

// ReopenWriteup returns ErrNotFound without a mark.
func (t *Tx) ReopenWriteup(challengeID string) error {
	return t.execOne("DELETE FROM writeup_completions WHERE challenge_id = ?", challengeID)
}

// SolvedWithIncompleteWriteup returns the solved challenges without a complete writeup in the teams of the user,
// from competitions that have started and have not ended before the time:
// the latest competition first, then the latest solve.
func (t *Tx) SolvedWithIncompleteWriteup(userID string, endedSince time.Time) ([]model.WriteupDue, error) {
	return list(t, func(row scanner, d *model.WriteupDue) error {
		return row.Scan(&d.Competition.ID, &d.Competition.TeamID, &d.Competition.Name,
			&d.Challenge.ID, &d.Challenge.Name, &d.Challenge.Points)
	}, `SELECT c.id, c.team_id, c.name, h.id, h.name, h.points
		FROM memberships m
		JOIN competitions c ON c.team_id = m.team_id
		JOIN challenges h ON h.competition_id = c.id
		WHERE m.user_id = ?1 AND m.team_id IN `+liveTeams+` AND c.deleted_at IS NULL
			AND (c.starts_at IS NULL OR c.starts_at <= ?2) AND (c.ends_at IS NULL OR c.ends_at >= ?3)
			AND h.state = 'solved' AND NOT EXISTS (SELECT 1 FROM writeup_completions WHERE challenge_id = h.id)
		ORDER BY c.starts_at DESC NULLS FIRST, c.name COLLATE NOCASE, c.id, h.state_since DESC, h.id`,
		userID, t.now.Unix(), endedSince.Unix())
}
