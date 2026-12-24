package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var flagColumns = `fl.id, fl.challenge_id, fl.based_on, u.id, u.name, ` + agentOf("fl") + `, fl.at, fl.status,
	EXISTS (SELECT 1 FROM json_each(fl.based_on) b JOIN findings f ON f.challenge_id = fl.challenge_id AND f.number = b.value
		WHERE ` + overturned + `)`

const fromFlags = " FROM flags fl JOIN users u ON u.id = fl.user_id "

func (t *Tx) CreateFlag(f model.FlagWithText) (id string, err error) {
	basedOn, err := json.Marshal(f.BasedOn)
	if err != nil {
		return "", err
	}
	id = newID()
	return id, t.exec(`INSERT INTO flags (id, challenge_id, text, based_on, user_id, agent_id, at, status)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		id, f.ChallengeID, f.Text, string(basedOn), f.Actor.User.ID, f.Actor.AgentID(), f.At.Unix(), f.Status)
}

func (t *Tx) Flag(flagID string) (flag model.Flag, err error) {
	err = scanFlag(t.row("SELECT "+flagColumns+fromFlags+"WHERE fl.id = ?", flagID), &flag)
	return flag, err
}

func (t *Tx) FlagByText(challengeID, text string) (flag model.Flag, err error) {
	err = scanFlag(t.row("SELECT "+flagColumns+fromFlags+"WHERE fl.challenge_id = ? AND fl.text = ?", challengeID, text), &flag)
	return flag, err
}

func (t *Tx) CountFlags(challengeID string) (unsubmitted, total int, err error) {
	err = t.row("SELECT count(*) FILTER (WHERE status = 'unsubmitted'), count(*) FROM flags WHERE challenge_id = ?", challengeID).
		Scan(&unsubmitted, &total)
	return unsubmitted, total, err
}

// FlagsWithText returns the flags of the challenge, oldest first.
func (t *Tx) FlagsWithText(challengeID string) ([]model.FlagWithText, error) {
	return list(t, func(row scanner, f *model.FlagWithText) error { return scanFlag(row, &f.Flag, &f.Text) },
		"SELECT "+flagColumns+", fl.text"+fromFlags+"WHERE fl.challenge_id = ? ORDER BY fl.at, fl.rowid", challengeID)
}

func scanFlag(row scanner, f *model.Flag, more ...any) error {
	var basedOn []byte
	var at int64
	err := row.Scan(append([]any{
		&f.ID, &f.ChallengeID, &basedOn, &f.Actor.User.ID, &f.Actor.User.Name, agentColumn{&f.Actor}, &at, &f.Status, &f.PremiseOverturned,
	}, more...)...)
	if err != nil {
		return err
	}
	f.At = time.Unix(at, 0).UTC()
	return json.Unmarshal(basedOn, &f.BasedOn)
}
