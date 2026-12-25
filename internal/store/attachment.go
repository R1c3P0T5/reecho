package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const selectAttachments = "SELECT id, challenge_id, source, name FROM attachments "

var selectAttachmentVersions = `SELECT v.attachment_id, v.version, v.sha256, v.size,
	coalesce(u.id, ''), coalesce(u.name, ''), ` + agentOf("v") + `, coalesce(v.system, ''), v.at
	FROM attachment_versions v LEFT JOIN users u ON u.id = v.user_id `

// AttachmentID returns ErrNotFound when the challenge has no such file.
func (t *Tx) AttachmentID(challengeID string, source model.AttachmentSource, name string) (id string, err error) {
	err = t.row("SELECT id FROM attachments WHERE challenge_id = ? AND source = ? AND name = ?",
		challengeID, source, name).Scan(&id)
	return id, err
}

func (t *Tx) CreateAttachment(a model.Attachment) (id string, err error) {
	id = newID()
	return id, t.exec("INSERT INTO attachments (id, challenge_id, source, name) VALUES (?, ?, ?, ?)",
		id, a.ChallengeID, a.Source, a.Name)
}

// AddAttachmentVersion numbers the versions of an attachment from 1.
func (t *Tx) AddAttachmentVersion(attachmentID string, v model.AttachmentVersion) (version int64, err error) {
	err = t.row(`INSERT INTO attachment_versions (attachment_id, version, sha256, size, user_id, agent_id, system, at)
		VALUES (?1, (SELECT coalesce(max(version), 0) + 1 FROM attachment_versions WHERE attachment_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7)
		RETURNING version`,
		attachmentID, v.SHA256, v.Size, textOrNull(v.Actor.User.ID), v.Actor.AgentID(), textOrNull(string(v.Actor.System)),
		v.At.Unix()).Scan(&version)
	return version, err
}

func (t *Tx) Attachment(attachmentID string) (attachment model.Attachment, err error) {
	if err = scanAttachment(t.row(selectAttachments+"WHERE id = ?", attachmentID), &attachment); err != nil {
		return attachment, err
	}
	versions, err := list(t, scanAttachmentVersion, selectAttachmentVersions+
		"WHERE v.attachment_id = ? ORDER BY v.version", attachmentID)
	for _, version := range versions {
		attachment.Versions = append(attachment.Versions, version.AttachmentVersion)
	}
	return attachment, err
}

// Attachments returns the files from the organizers first, each group by name.
func (t *Tx) Attachments(challengeID string) ([]model.Attachment, error) {
	attachments, err := list(t, scanAttachment, selectAttachments+
		"WHERE challenge_id = ? ORDER BY source, name COLLATE NOCASE, id", challengeID)
	if err != nil {
		return nil, err
	}
	versions, err := list(t, scanAttachmentVersion, selectAttachmentVersions+
		`JOIN attachments a ON a.id = v.attachment_id WHERE a.challenge_id = ? ORDER BY v.version`, challengeID)
	byID := map[string]*model.Attachment{}
	for i := range attachments {
		byID[attachments[i].ID] = &attachments[i]
	}
	for _, version := range versions {
		attachment := byID[version.attachmentID]
		attachment.Versions = append(attachment.Versions, version.AttachmentVersion)
	}
	return attachments, err
}

func (t *Tx) CountAttachmentVersions(challengeID string) (count int, err error) {
	err = t.row(`SELECT count(*) FROM attachment_versions v JOIN attachments a ON a.id = v.attachment_id
		WHERE a.challenge_id = ?`, challengeID).Scan(&count)
	return count, err
}

const contentOfTeam = `FROM attachment_versions v
	JOIN attachments a ON a.id = v.attachment_id
	JOIN challenges h ON h.id = a.challenge_id
	JOIN competitions c ON c.id = h.competition_id
	WHERE c.team_id = ?`

// AttachmentBytes counts content that several attachments of the team share once.
func (t *Tx) AttachmentBytes(teamID string) (bytes int64, err error) {
	err = t.row("SELECT coalesce(sum(size), 0) FROM (SELECT DISTINCT v.sha256, v.size "+contentOfTeam+")", teamID).
		Scan(&bytes)
	return bytes, err
}

func (t *Tx) TeamHasContent(teamID, sha256 string) (has bool, err error) {
	err = t.row("SELECT EXISTS (SELECT 1 "+contentOfTeam+" AND v.sha256 = ?)", teamID, sha256).Scan(&has)
	return has, err
}

// HasContent is true while an attachment of any team has the content.
func (t *Tx) HasContent(sha256 string) (has bool, err error) {
	err = t.row("SELECT EXISTS (SELECT 1 FROM attachment_versions WHERE sha256 = ?)", sha256).Scan(&has)
	return has, err
}

func (t *Tx) Content() (hashes []string, err error) {
	return list(t, scanString, "SELECT DISTINCT sha256 FROM attachment_versions")
}

// ReleasedContent returns what the attachments held that this transaction deleted. Other attachments can still hold it.
func (t *Tx) ReleasedContent() []string { return t.releasedContent }

// releaseContent takes a condition on the challenge h.
func (t *Tx) releaseContent(condition, id string) error {
	hashes, err := list(t, scanString, `SELECT DISTINCT v.sha256 FROM attachment_versions v
		JOIN attachments a ON a.id = v.attachment_id
		JOIN challenges h ON h.id = a.challenge_id WHERE `+condition, id)
	t.releasedContent = append(t.releasedContent, hashes...)
	return err
}

func scanString(row scanner, value *string) error { return row.Scan(value) }

func scanAttachment(row scanner, a *model.Attachment) error {
	a.Versions = []model.AttachmentVersion{}
	return row.Scan(&a.ID, &a.ChallengeID, &a.Source, &a.Name)
}

type attachmentVersion struct {
	attachmentID string
	model.AttachmentVersion
}

func scanAttachmentVersion(row scanner, v *attachmentVersion) error {
	var at int64
	err := row.Scan(&v.attachmentID, &v.Version, &v.SHA256, &v.Size,
		&v.Actor.User.ID, &v.Actor.User.Name, agentColumn{&v.Actor}, &v.Actor.System, &at)
	v.At = time.Unix(at, 0).UTC()
	return err
}
