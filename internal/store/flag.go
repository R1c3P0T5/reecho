package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var flagColumns = `fl.id, fl.challenge_id, fl.based_on, u.id, u.name, ` + agentOf("fl") + `, fl.at, fl.status,
	EXISTS (SELECT 1 FROM json_each(fl.based_on) b JOIN findings f ON f.challenge_id = fl.challenge_id AND f.number = b.value
		WHERE ` + overturned + `),
	judge.id, judge.name, j.at, j.note`

const fromFlags = ` FROM flags fl JOIN users u ON u.id = fl.user_id
	LEFT JOIN flag_judgments j ON j.flag_id = fl.id AND j.number = (SELECT max(number) FROM flag_judgments WHERE flag_id = fl.id)
	LEFT JOIN users judge ON judge.id = j.user_id `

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

// JudgeFlag keeps the earlier judgments.
func (t *Tx) JudgeFlag(
	flagID string, status model.FlagStatus, judge model.UserIdentity, at time.Time, note string,
) error {
	if err := t.exec("UPDATE flags SET status = ? WHERE id = ?", status, flagID); err != nil {
		return err
	}
	return t.exec(`INSERT INTO flag_judgments (flag_id, number, status, note, user_id, at)
		VALUES (?1, (SELECT coalesce(max(number), 0) + 1 FROM flag_judgments WHERE flag_id = ?1), ?2, ?3, ?4, ?5)`,
		flagID, status, note, judge.ID, at.Unix())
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

// Flags returns the flags of the challenge, oldest first.
func (t *Tx) Flags(challengeID string) ([]model.Flag, error) {
	return list(t, func(row scanner, f *model.Flag) error { return scanFlag(row, f) },
		"SELECT "+flagColumns+fromFlags+"WHERE fl.challenge_id = ? ORDER BY fl.at, fl.rowid", challengeID)
}

// FlagsWithText returns the flags of the challenge, oldest first.
func (t *Tx) FlagsWithText(challengeID string) ([]model.FlagWithText, error) {
	return list(t, func(row scanner, f *model.FlagWithText) error { return scanFlag(row, &f.Flag, &f.Text) },
		"SELECT "+flagColumns+", fl.text"+fromFlags+"WHERE fl.challenge_id = ? ORDER BY fl.at, fl.rowid", challengeID)
}

func scanFlag(row scanner, f *model.Flag, more ...any) error {
	var basedOn []byte
	var at int64
	var judgeID, judgeName, note *string
	var judgedAt *int64
	err := row.Scan(append([]any{
		&f.ID, &f.ChallengeID, &basedOn, &f.Actor.User.ID, &f.Actor.User.Name,
		agentColumn{&f.Actor},
		&at, &f.Status, &f.PremiseOverturned,
		&judgeID, &judgeName, &judgedAt, &note,
	}, more...)...)
	if err != nil {
		return err
	}
	f.At = time.Unix(at, 0).UTC()
	if judgedAt != nil {
		judge := model.Actor{User: model.UserIdentity{ID: *judgeID, Name: *judgeName}}
		f.Judgment = &model.FlagJudgment{Actor: judge, At: time.Unix(*judgedAt, 0).UTC(), Note: *note}
	}
	return json.Unmarshal(basedOn, &f.BasedOn)
}
