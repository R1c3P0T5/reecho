package store

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// Every reader of a challenge selects its state with these, from the table as h.
// doing is not stored: an open challenge reads as doing while a claim on it is active at ?1, the time of the transaction.
const (
	activeClaimStart = `(SELECT min(started_at) FROM claims WHERE challenge_id = h.id AND ended_at IS NULL AND expires_at > ?1)`
	lastClaimEnd     = `(SELECT max(coalesce(ended_at, expires_at)) FROM claims
		WHERE challenge_id = h.id AND (ended_at IS NOT NULL OR expires_at <= ?1))`
	stateColumn      = `iif(h.state = 'open' AND ` + activeClaimStart + ` IS NOT NULL, 'doing', h.state)`
	stateSinceColumn = `iif(h.state = 'open',
		max(h.state_since, coalesce(` + activeClaimStart + `, ` + lastClaimEnd + `, 0)), h.state_since)`
)

// The first parameter is the time of the transaction, which tells the ended claims from the active ones.
const summaryColumns = `h.id, h.name, h.category, h.points, h.connection,
	` + stateColumn + `, ` + stateSinceColumn + `, h.state_note,
	` + lastClaimEnd + `,
	(SELECT at FROM events WHERE challenge_id = h.id ORDER BY seq DESC LIMIT 1),
	h.external_id, h.locked, h.external_id IS NOT NULL AND h.solved_on_platform, h.missing_on_platform_since`

var selectChallenges = `SELECT ` + summaryColumns + `, c.team_id, c.id, h.author, h.description, h.hints, h.version, r.at,
		` + contentVersion + `,
		(SELECT r.at ` + contentRevisions + ` ORDER BY r.version DESC LIMIT 1),
		coalesce(h.previous_platform_url, ''), h.previous_external_id, h.external_id IS NULL AND h.solved_on_platform
	FROM challenges h
	JOIN competitions c ON c.id = h.competition_id
	JOIN challenge_revisions r ON r.challenge_id = h.id AND r.version = h.version `

func (t *Tx) CreateChallenge(c model.Challenge) (id string, err error) {
	hints, err := encodeHints(c.Hints)
	if err != nil {
		return "", err
	}
	id = newID()
	return id, t.exec(`INSERT INTO challenges
		(id, competition_id, name, category, points, connection, state, state_since, state_note, version, description,
			external_id, locked, solved_on_platform, hints, author)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, c.CompetitionID, c.Name, c.Category, c.Points, c.Connection,
		c.State, c.StateSince.Unix(), c.StateNote, c.Version, c.Description,
		c.CTFdID, c.Locked, c.SolvedOnCTFd, hints, c.Author)
}

// UpdateChallenge leaves the state and the CTFd ID as they are,
// and also solved_on_platform of a challenge of the team, which is what its previous CTFd last reported.
func (t *Tx) UpdateChallenge(c model.Challenge) error {
	hints, err := encodeHints(c.Hints)
	if err != nil {
		return err
	}
	return t.exec(`UPDATE challenges
		SET name = ?, category = ?, points = ?, connection = ?, version = ?, description = ?,
			locked = ?, solved_on_platform = iif(external_id IS NULL, solved_on_platform, ?), missing_on_platform_since = ?,
			hints = ?, author = ? WHERE id = ?`,
		c.Name, c.Category, c.Points, c.Connection, c.Version, c.Description,
		c.Locked, c.SolvedOnCTFd, unixOrNull(c.MissingOnCTFdSince), hints, c.Author, c.ID)
}

func encodeHints(hints []model.Hint) (string, error) {
	encoded, err := json.Marshal(append([]model.Hint{}, hints...))
	return string(encoded), err
}

func (t *Tx) SetChallengeState(challengeID string, state model.ChallengeState, since time.Time, note string) error {
	return t.exec("UPDATE challenges SET state = ?, state_since = ?, state_note = ? WHERE id = ?",
		state, since.Unix(), note, challengeID)
}

func (t *Tx) DeleteChallenge(challengeID string) error {
	if err := t.releaseContent("v.challenge_id = ?", challengeID); err != nil {
		return err
	}
	return t.exec("DELETE FROM challenges WHERE id = ?", challengeID)
}

// UnlinkCTFdChallenges hands the challenges that the CTFd at the address managed to the team.
func (t *Tx) UnlinkCTFdChallenges(competitionID, address string) error {
	return t.exec(`UPDATE challenges
		SET previous_external_id = external_id, external_id = NULL, locked = 0, missing_on_platform_since = NULL, previous_platform_url = ?
		WHERE competition_id = ? AND external_id IS NOT NULL`, address, competitionID)
}

// ClearPreviousCTFdID makes room for the challenge that CTFd manages under the ID from now on.
func (t *Tx) ClearPreviousCTFdID(competitionID, ctfdID string) error {
	return t.exec("UPDATE challenges SET previous_external_id = NULL WHERE competition_id = ? AND previous_external_id = ?",
		competitionID, ctfdID)
}

// AddRevision copies the challenge as it is now, with the current version of each file from the organizers.
func (t *Tx) AddRevision(challengeID string, changed []string, editor model.Actor, at time.Time) error {
	encoded, err := json.Marshal(changed)
	if err != nil {
		return err
	}
	err = t.exec(`INSERT INTO challenge_revisions
		(challenge_id, version, name, category, author, description, connection, hints, changed, user_id, agent_id, system, at)
		SELECT id, version, name, category, author, description, connection, hints, ?, ?, ?, ?, ? FROM challenges WHERE id = ?`,
		string(encoded), textOrNull(editor.User.ID), editor.ClientID(), textOrNull(string(editor.System)), at.Unix(), challengeID)
	if err != nil {
		return err
	}
	return t.exec(`INSERT INTO challenge_revision_files (challenge_id, version, attachment_id, attachment_version)
		SELECT h.id, h.version, a.id, iif(a.not_stored_reason IS NULL,
			(SELECT max(version) FROM attachment_versions WHERE attachment_id = a.id), NULL)
		FROM challenges h
		JOIN attachments a ON a.challenge_id = h.id AND a.source = 'challenge' AND NOT a.removed
		WHERE h.id = ?`, challengeID)
}

// PutFileInRevision adds the file, with its newest content, to the revision of the current version of the challenge.
func (t *Tx) PutFileInRevision(challengeID, attachmentID string) error {
	return t.exec(`INSERT INTO challenge_revision_files (challenge_id, version, attachment_id, attachment_version)
		SELECT id, version, ?2, (SELECT max(version) FROM attachment_versions WHERE attachment_id = ?2)
		FROM challenges WHERE id = ?1
		ON CONFLICT DO UPDATE SET attachment_version = excluded.attachment_version`, challengeID, attachmentID)
}

// CopyHintsToRevision puts the hints of the challenge into the revision of its version.
func (t *Tx) CopyHintsToRevision(challengeID string) error {
	return t.exec(`UPDATE challenge_revisions SET hints = h.hints FROM challenges h
		WHERE h.id = ? AND challenge_id = h.id AND challenge_revisions.version = h.version`, challengeID)
}

// CopyFileToRevision puts the stored version of the file into the revision of the current version of the challenge.
func (t *Tx) CopyFileToRevision(challengeID, attachmentID string) error {
	return t.exec(`UPDATE challenge_revision_files
		SET attachment_version = (SELECT max(version) FROM attachment_versions WHERE attachment_id = ?2)
		WHERE challenge_id = ?1 AND attachment_id = ?2 AND version = (SELECT version FROM challenges WHERE id = ?1)`,
		challengeID, attachmentID)
}

// Challenge returns the challenge with all its findings, comments, attachments, announcements and flags, without the text
// of the flags, and the version of its writeup without the text.
func (t *Tx) Challenge(challengeID string) (challenge model.Challenge, err error) {
	if challenge, err = t.ChallengeWithoutFindings(challengeID); err != nil {
		return challenge, err
	}
	if challenge.Findings, err = t.findings(challengeID, everyBody); err != nil {
		return challenge, err
	}
	if challenge.Attachments, err = t.Attachments(challengeID); err != nil {
		return challenge, err
	}
	if challenge.Pictures, err = t.Pictures(challengeID); err != nil {
		return challenge, err
	}
	if challenge.Flags, err = t.Flags(challengeID); err != nil {
		return challenge, err
	}
	if challenge.Announcements, err = t.announcementsAbout(challengeID); err != nil {
		return challenge, err
	}
	writeups, err := t.writeupStates("h.id = ?", challengeID)
	if err != nil {
		return challenge, err
	}
	challenge.Writeup = writeups[challengeID]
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
	if err = scanChallenge(t.row(selectChallenges+"WHERE h.id = ?2", t.now.Unix(), challengeID), &challenge); err != nil {
		return challenge, err
	}
	challenge.Claims, err = t.Claims(challengeID)
	return challenge, err
}

// ChallengesWithoutFindings leaves out the claims and comments of the challenges too.
func (t *Tx) ChallengesWithoutFindings(competitionID string) ([]model.Challenge, error) {
	return list(t, scanChallenge, selectChallenges+"WHERE h.competition_id = ?2 ORDER BY h.id",
		t.now.Unix(), competitionID)
}

// ChallengeKey is what a sync finds a challenge by.
type ChallengeKey struct {
	ID, Name string
	// CTFdID, PreviousCTFdURL and PreviousCTFdID are those of model.Challenge.
	CTFdID          *string
	PreviousCTFdURL string
	PreviousCTFdID  *string
	IsMissing       bool
}

// ChallengeKeys spares a sync the text of every challenge, of which a competition can have many megabytes.
func (t *Tx) ChallengeKeys(competitionID string) ([]ChallengeKey, error) {
	return list(t, func(row scanner, k *ChallengeKey) error {
		return row.Scan(&k.ID, &k.Name, &k.CTFdID, &k.PreviousCTFdURL, &k.PreviousCTFdID, &k.IsMissing)
	}, `SELECT id, name, external_id, coalesce(previous_platform_url, ''), previous_external_id, missing_on_platform_since IS NOT NULL
		FROM challenges WHERE competition_id = ? ORDER BY id`, competitionID)
}

// ChallengesNamedSince returns the IDs of the challenges that got their name at the time or later.
func (t *Tx) ChallengesNamedSince(competitionID string, since time.Time) ([]string, error) {
	return list(t, func(row scanner, id *string) error { return row.Scan(id) },
		`SELECT h.id FROM challenges h WHERE h.competition_id = ? AND EXISTS (
			SELECT 1 FROM challenge_revisions r WHERE r.challenge_id = h.id AND r.at >= ?
				AND (r.version = 1 OR EXISTS (SELECT 1 FROM json_each(r.changed) WHERE value = 'name')))`,
		competitionID, since.Unix())
}

func (t *Tx) ChallengeOfCTFd(competitionID, ctfdID string) (challenge model.Challenge, err error) {
	query := selectChallenges + "WHERE h.competition_id = ?2 AND h.external_id = ?3"
	err = scanChallenge(t.row(query, t.now.Unix(), competitionID, ctfdID), &challenge)
	return challenge, err
}

// LinkChallengeToCTFd makes CTFd the manager of the challenge.
func (t *Tx) LinkChallengeToCTFd(challengeID, ctfdID string) error {
	return t.exec(`UPDATE challenges SET external_id = ?, previous_platform_url = NULL, previous_external_id = NULL
		WHERE id = ?`, ctfdID, challengeID)
}

// UnlinkChallengeFromCTFd hands the challenge to the team without its ID, which another challenge has at the address.
func (t *Tx) UnlinkChallengeFromCTFd(challengeID, address string) error {
	return t.exec(`UPDATE challenges
		SET external_id = NULL, locked = 0, missing_on_platform_since = NULL, previous_platform_url = ?
		WHERE id = ?`, address, challengeID)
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
		challenges[i].ExpiredClaimants = []string{}
		byID[challenges[i].ID] = &challenges[i]
	}
	for _, claim := range claims {
		byID[claim.ChallengeID].Claims = append(byID[claim.ChallengeID].Claims, claim)
	}
	if err := t.setLastWorkers(competitionID, byID); err != nil {
		return nil, err
	}
	if err := t.setExpiredClaimants(competitionID, byID); err != nil {
		return nil, err
	}
	if err := t.countFindings(competitionID, byID); err != nil {
		return nil, err
	}
	if err := t.countFlags(competitionID, byID); err != nil {
		return nil, err
	}
	writeups, err := t.writeupStates("h.competition_id = ?", competitionID)
	for id, writeup := range writeups {
		byID[id].Writeup = writeup
	}
	return challenges, err
}

func scanChallenge(row scanner, c *model.Challenge) error {
	var updatedAt int64
	var contentUpdatedAt sql.NullInt64
	var hints []byte
	err := scanSummary(row, &c.ChallengeSummary,
		&c.TeamID, &c.CompetitionID, &c.Author, &c.Description, &hints, &c.Version, &updatedAt, &c.ContentVersion, &contentUpdatedAt,
		&c.PreviousCTFdURL, &c.PreviousCTFdID, &c.SolvedOnPreviousCTFd)
	if err != nil {
		return err
	}
	c.UpdatedAt = time.Unix(updatedAt, 0).UTC()
	c.ContentUpdatedAt = timeOrNil(contentUpdatedAt)
	return json.Unmarshal(hints, &c.Hints)
}

func scanSummary(row scanner, c *model.ChallengeSummary, more ...any) error {
	var stateSince, lastChangeAt int64
	var lastClaimEndedAt *int64
	var missingSince sql.NullInt64
	err := row.Scan(append([]any{
		&c.ID, &c.Name, &c.Category, &c.Points, &c.Connection,
		&c.State, &stateSince, &c.StateNote, &lastClaimEndedAt, &lastChangeAt,
		&c.CTFdID, &c.Locked, &c.SolvedOnCTFd, &missingSince,
	}, more...)...)
	if err != nil {
		return err
	}
	if lastClaimEndedAt != nil {
		c.LastClaimEndedAt = new(time.Unix(*lastClaimEndedAt, 0).UTC())
	}
	c.StateSince, c.LastChangeAt = time.Unix(stateSince, 0).UTC(), time.Unix(lastChangeAt, 0).UTC()
	c.MissingOnCTFdSince = timeOrNil(missingSince)
	c.ManagedBy = model.ManagedByTeam
	if c.CTFdID != nil {
		c.ManagedBy = model.ManagedByPlatform
	}
	return nil
}

func textOrNull(text string) sql.NullString {
	return sql.NullString{String: text, Valid: text != ""}
}
