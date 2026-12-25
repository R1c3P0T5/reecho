package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// CreateFinding keeps the version of the challenge, which tells later whether the challenge has changed since.
func (t *Tx) CreateFinding(challenge model.Challenge, f model.Finding) error {
	basedOn, err := json.Marshal(f.BasedOn)
	if err != nil {
		return err
	}
	return t.exec(`INSERT INTO findings
		(challenge_id, number, title, body, based_on, user_id, agent_id, at, challenge_version, status, version)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		challenge.ID, f.Number, f.Title, f.Body, string(basedOn), f.Actor.User.ID, f.Actor.ClientID(), f.At.Unix(),
		challenge.Version, f.Status, f.Version)
}

func (t *Tx) UpdateFinding(challengeID string, f model.Finding) error {
	basedOn, err := json.Marshal(f.BasedOn)
	if err != nil {
		return err
	}
	return t.exec(`UPDATE findings SET title = ?, body = ?, based_on = ?, status = ?, version = ?
		WHERE challenge_id = ? AND number = ?`,
		f.Title, f.Body, string(basedOn), f.Status, f.Version, challengeID, f.Number)
}

// AddFindingRevision copies the finding as it is now, before the edit.
func (t *Tx) AddFindingRevision(challengeID string, number int64, editor model.Actor, at time.Time) error {
	return t.exec(`INSERT INTO finding_revisions
		(challenge_id, finding, version, title, body, based_on, user_id, agent_id, at)
		SELECT challenge_id, number, version, title, body, based_on, ?, ?, ?
		FROM findings WHERE challenge_id = ? AND number = ?`,
		editor.User.ID, editor.ClientID(), at.Unix(), challengeID, number)
}

// FindingRevisions returns the replaced versions of the finding, oldest first.
func (t *Tx) FindingRevisions(challengeID string, number int64) ([]model.FindingRevision, error) {
	return list(t, func(row scanner, r *model.FindingRevision) error {
		var basedOn []byte
		var at int64
		err := row.Scan(&r.Version, &r.Title, &r.Body, &basedOn,
			&r.Replaced.Actor.User.ID, &r.Replaced.Actor.User.Name, clientColumn{&r.Replaced.Actor}, &at)
		if err != nil {
			return err
		}
		r.Replaced.At = time.Unix(at, 0).UTC()
		return json.Unmarshal(basedOn, &r.BasedOn)
	}, `SELECT r.version, r.title, r.body, r.based_on, u.id, u.name, `+clientOf("r")+`, r.at
		FROM finding_revisions r JOIN users u ON u.id = r.user_id
		WHERE r.challenge_id = ? AND r.finding = ? ORDER BY r.version`, challengeID, number)
}

// AddVerdict takes the version that the verdict gives the finding.
func (t *Tx) AddVerdict(challenge model.Challenge, version int64, v model.Verdict) error {
	return t.exec(`INSERT INTO finding_verdicts
		(challenge_id, finding, version, challenge_version, status, reason, duplicate_of, note, user_id, agent_id, at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		challenge.ID, v.Finding, version, challenge.Version, v.Status, v.Reason, v.DuplicateOf, v.Note,
		v.Actor.User.ID, v.Actor.ClientID(), v.At.Unix())
}

// UndoVerdict leaves the row, which the history of the finding shows.
func (t *Tx) UndoVerdict(challengeID string, finding, version int64, at time.Time) error {
	return t.exec("UPDATE finding_verdicts SET undone_at = ? WHERE challenge_id = ? AND finding = ? AND version = ?",
		at.Unix(), challengeID, finding, version)
}

// LastFindingChange returns the last event that changed the finding or commented on it.
func (t *Tx) LastFindingChange(challengeID string, finding int64) (seq int64, change model.EventType, err error) {
	err = t.row(`SELECT seq, type FROM events
		WHERE challenge_id = ? AND type IN ('finding_edited', 'finding_judged', 'verdict_undone', 'commented')
			AND data ->> 'finding' = ?
		ORDER BY seq DESC LIMIT 1`, challengeID, finding).Scan(&seq, &change)
	return seq, change, err
}

func (t *Tx) verdicts(challengeID string) ([]model.Verdict, error) {
	return list(t, func(row scanner, v *model.Verdict) error {
		var at int64
		var undoneAt *int64
		err := row.Scan(&v.Finding, &v.Version, &v.Status, &v.Reason, &v.DuplicateOf, &v.Note,
			&v.Actor.User.ID, &v.Actor.User.Name, clientColumn{&v.Actor}, &at, &undoneAt)
		v.At = time.Unix(at, 0).UTC()
		if undoneAt != nil {
			v.UndoneAt = new(time.Unix(*undoneAt, 0).UTC())
		}
		return err
	}, `SELECT v.finding, v.version, v.status, v.reason, v.duplicate_of, v.note, u.id, u.name, `+clientOf("v")+`,
			v.at, v.undone_at
		FROM finding_verdicts v JOIN users u ON u.id = v.user_id
		WHERE v.challenge_id = ? ORDER BY v.finding, v.version`, challengeID)
}

// FindingsWithoutBodies returns what the rules about the findings of a challenge need.
func (t *Tx) FindingsWithoutBodies(challengeID string) ([]model.Finding, error) {
	return t.findings(challengeID, noBody)
}

// Finding returns the finding with its comments.
func (t *Tx) Finding(challengeID string, number int64) (finding model.Finding, err error) {
	findings, err := t.findings(challengeID, number)
	if err != nil {
		return finding, err
	}
	if number < 1 || number > int64(len(findings)) {
		return finding, ErrNotFound
	}
	finding = findings[number-1]
	comments, err := t.comments(challengeID, number)
	finding.Comments = append(finding.Comments, comments...)
	return finding, err
}

// overturned is true when the finding f was confirmed once and is not any more.
const overturned = `f.status <> 'confirmed' AND EXISTS (SELECT 1 FROM finding_verdicts
	WHERE challenge_id = f.challenge_id AND finding = f.number AND status = 'confirmed' AND undone_at IS NULL)`

// The condition is that of the index challenge_revisions_content, which SQLite uses only when both read the same.
// '"file' is the start of "files" and of "file:" with a name.
const contentRevisions = `FROM challenge_revisions r WHERE r.challenge_id = h.id
	AND (instr(r.changed, '"description"') OR instr(r.changed, '"file'))`

// contentVersion is the last version of the challenge h that changed the description or the files.
const contentVersion = `coalesce((SELECT max(r.version) ` + contentRevisions + `), 1)`

// checkedVersion is the version of the challenge that the finding f was written for, or confirmed on later.
const checkedVersion = `max(f.challenge_version, coalesce(iif(f.status = 'confirmed', (SELECT v.challenge_version
	FROM finding_verdicts v WHERE v.challenge_id = f.challenge_id AND v.finding = f.number AND v.undone_at IS NULL
	ORDER BY v.version DESC LIMIT 1)), 0))`

// In place of the number of the one finding to read the body of.
const (
	everyBody int64 = 0
	noBody    int64 = -1
)

// findings returns the findings by number, which runs from 1 without gaps because none is ever deleted.
func (t *Tx) findings(challengeID string, withBody int64) ([]model.Finding, error) {
	findings, err := list(t, scanFinding, `SELECT f.number, f.title, iif(?2 IN (0, f.number), f.body, ''), f.based_on,
			u.id, u.name, `+clientOf("f")+`, f.at, f.status, f.version,
			f.challenge_version, f.status <> 'closed' AND `+checkedVersion+` < `+contentVersion+`, editor.id, editor.name, `+clientOf("r")+`, r.at,
			`+overturned+`
		FROM findings f
		JOIN users u ON u.id = f.user_id
		JOIN challenges h ON h.id = f.challenge_id
		LEFT JOIN finding_revisions r ON r.challenge_id = f.challenge_id AND r.finding = f.number AND r.version =
			(SELECT max(version) FROM finding_revisions WHERE challenge_id = f.challenge_id AND finding = f.number)
		LEFT JOIN users editor ON editor.id = r.user_id
		WHERE f.challenge_id = ?1 ORDER BY f.number`, challengeID, withBody)
	if err != nil {
		return nil, err
	}
	verdicts, err := t.verdicts(challengeID)
	if err != nil {
		return nil, err
	}
	for _, verdict := range verdicts {
		finding := &findings[verdict.Finding-1]
		finding.Verdicts = append(finding.Verdicts, verdict)
	}
	return findings, nil
}

func scanFinding(row scanner, f *model.Finding) error {
	var basedOn []byte
	var at int64
	var editor model.Actor
	var editorID, editorName *string
	var editedAt *int64
	err := row.Scan(&f.Number, &f.Title, &f.Body, &basedOn, &f.Actor.User.ID, &f.Actor.User.Name, clientColumn{&f.Actor},
		&at, &f.Status, &f.Version, &f.ChallengeVersion, &f.BeforeUpdate, &editorID, &editorName, clientColumn{&editor}, &editedAt, &f.Overturned)
	if err != nil {
		return err
	}
	f.At = time.Unix(at, 0).UTC()
	f.Verdicts, f.Comments = []model.Verdict{}, []model.Comment{}
	if editedAt != nil {
		editor.User = model.UserIdentity{ID: *editorID, Name: *editorName}
		f.LastEdit = &model.FindingEditor{Actor: editor, At: time.Unix(*editedAt, 0).UTC()}
	}
	return json.Unmarshal(basedOn, &f.BasedOn)
}

// closeReason is the reason of the standing verdict on the finding f.
const (
	closeReason = `(SELECT v.reason ` + lastVerdict
	verdictNote = `(SELECT v.note ` + lastVerdict
	lastVerdict = `FROM finding_verdicts v
		WHERE v.challenge_id = f.challenge_id AND v.finding = f.number AND v.undone_at IS NULL
		ORDER BY v.version DESC LIMIT 1)`
)

// countFindings sets the counts and the last finding of the given challenges of the competition.
func (t *Tx) countFindings(competitionID string, challenges map[string]*model.BoardChallenge) error {
	counted, err := list(t, func(row scanner, c *model.BoardChallenge) error {
		var number *int64
		var title *string
		err := row.Scan(&c.ID, &c.Findings.Open, &c.Findings.Confirmed, &c.Findings.Closed, &number, &title)
		if number != nil {
			c.LastFinding = &model.FindingTitle{Number: *number, Title: *title}
		}
		return err
	}, `SELECT counted.challenge_id, counted.open, counted.confirmed, counted.closed, last.number, last.title
		FROM (
			SELECT f.challenge_id, count(*) FILTER (WHERE f.status = 'open') AS open,
				count(*) FILTER (WHERE f.status = 'confirmed') AS confirmed,
				count(*) FILTER (WHERE f.status = 'closed') AS closed,
				max(f.number) FILTER (WHERE f.status <> 'closed') AS newest
			FROM findings f JOIN challenges h ON h.id = f.challenge_id
			WHERE h.competition_id = ? GROUP BY f.challenge_id
		) counted
		LEFT JOIN findings last ON last.challenge_id = counted.challenge_id AND last.number = counted.newest`,
		competitionID)
	for _, c := range counted {
		challenges[c.ID].Findings, challenges[c.ID].LastFinding = c.Findings, c.LastFinding
	}
	return err
}
