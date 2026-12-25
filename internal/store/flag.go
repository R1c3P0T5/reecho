package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var flagColumns = `fl.id, fl.challenge_id, fl.based_on, u.id, u.name, ` + clientOf("fl") + `, fl.at, fl.status,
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
	return id, t.exec(`INSERT INTO flags (id, challenge_id, number, text, based_on, user_id, agent_id, at, status)
		VALUES (?1, ?2, (SELECT coalesce(max(number), 0) + 1 FROM flags WHERE challenge_id = ?2), ?3, ?4, ?5, ?6, ?7, ?8)`,
		id, f.ChallengeID, f.Text, string(basedOn), f.Actor.User.ID, f.Actor.ClientID(), f.At.Unix(), f.Status)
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
		"SELECT "+flagColumns+fromFlags+"WHERE fl.challenge_id = ? ORDER BY fl.number", challengeID)
}

// FlagsOfChallenges returns the flags of each challenge, oldest first.
func (t *Tx) FlagsOfChallenges(challengeIDs []string) (map[string][]model.Flag, error) {
	encoded, err := json.Marshal(challengeIDs)
	if err != nil {
		return nil, err
	}
	flags, err := list(t, func(row scanner, f *model.Flag) error { return scanFlag(row, f) },
		"SELECT "+flagColumns+fromFlags+`WHERE fl.challenge_id IN (SELECT value FROM json_each(?)) ORDER BY fl.number`,
		string(encoded))
	byChallenge := map[string][]model.Flag{}
	for _, flag := range flags {
		byChallenge[flag.ChallengeID] = append(byChallenge[flag.ChallengeID], flag)
	}
	return byChallenge, err
}

// FlagsWithText returns the flags of the challenge, oldest first.
func (t *Tx) FlagsWithText(challengeID string) ([]model.FlagWithText, error) {
	return list(t, func(row scanner, f *model.FlagWithText) error { return scanFlag(row, &f.Flag, &f.Text) },
		"SELECT "+flagColumns+", fl.text"+fromFlags+"WHERE fl.challenge_id = ? ORDER BY fl.number", challengeID)
}

func scanFlag(row scanner, f *model.Flag, more ...any) error {
	var basedOn []byte
	var at int64
	var judgeID, judgeName, note *string
	var judgedAt *int64
	err := row.Scan(append([]any{
		&f.ID, &f.ChallengeID, &basedOn, &f.Actor.User.ID, &f.Actor.User.Name,
		clientColumn{&f.Actor},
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

// unsubmittedSince is when an unsubmitted flag was last judged, or saved when it never was.
func unsubmittedSince(alias string) string {
	return "coalesce((SELECT max(at) FROM flag_judgments WHERE flag_id = " + alias + ".id), " + alias + ".at)"
}

// countFlags sets the counts of the given challenges of the competition.
func (t *Tx) countFlags(competitionID string, challenges map[string]*model.BoardChallenge) error {
	counted, err := list(t, func(row scanner, c *model.BoardChallenge) error {
		var userID, userName *string
		var actor model.Actor
		var at *int64
		err := row.Scan(&c.ID, &c.Flags.Unsubmitted, &c.Flags.Accepted, &userID, &userName, clientColumn{&actor}, &at)
		if userID != nil {
			actor.User = model.UserIdentity{ID: *userID, Name: *userName}
			c.Flags.OldestUnsubmitted = &model.UnsubmittedFlag{Actor: actor, At: time.Unix(*at, 0).UTC()}
		}
		return err
	}, `SELECT counts.challenge_id, counts.unsubmitted, counts.accepted, u.id, u.name, `+clientOf("oldest")+`, `+unsubmittedSince("oldest")+`
		FROM (SELECT fl.challenge_id, count(*) FILTER (WHERE fl.status = 'unsubmitted') AS unsubmitted,
				count(*) FILTER (WHERE fl.status = 'accepted') AS accepted
			FROM flags fl JOIN challenges h ON h.id = fl.challenge_id
			WHERE h.competition_id = ? GROUP BY fl.challenge_id) counts
		LEFT JOIN flags oldest ON oldest.id =
			(SELECT fl.id FROM flags fl WHERE fl.challenge_id = counts.challenge_id AND fl.status = 'unsubmitted'
				ORDER BY `+unsubmittedSince("fl")+`, fl.number LIMIT 1)
		LEFT JOIN users u ON u.id = oldest.user_id`, competitionID)
	for _, c := range counted {
		challenges[c.ID].Flags = c.Flags
	}
	return err
}
