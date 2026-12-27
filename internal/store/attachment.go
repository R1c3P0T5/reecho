package store

import (
	"database/sql"
	"slices"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const selectAttachments = `SELECT a.id, a.challenge_id, a.source, a.name, a.external_path, a.not_stored_reason,
	coalesce(a.external_etag, ''), a.download_failures, a.download_retry_at, a.removed, a.deleted_at, d.id, d.name,
	(SELECT iif(count(DISTINCT user_id) = 1, max(user_id), NULL) FROM attachment_versions
		WHERE attachment_id = a.id AND a.deleted_at IS NOT NULL)
	FROM attachments a LEFT JOIN users d ON d.id = a.deleted_by `

var selectAttachmentVersions = `SELECT v.attachment_id, v.version, v.sha256, v.size,
	coalesce(u.id, ''), coalesce(u.name, ''), ` + clientOf("v") + `, coalesce(v.system, ''), v.at, i.format, i.width, i.height
	FROM attachment_versions v
	-- A deleted file has no version that can be read.
	JOIN attachments a ON a.id = v.attachment_id AND a.deleted_at IS NULL
	LEFT JOIN users u ON u.id = v.user_id LEFT JOIN content_images i ON i.sha256 = v.sha256 `

// CTFdFile is what the last sync left of a file on CTFd.
type CTFdFile struct {
	// ChallengeID is the ID of the challenge on the CTFd that manages it, or that did before.
	ChallengeID string
	// PreviousURL is the address of the CTFd that managed the challenge before, or empty for the connected one.
	PreviousURL     string
	Path            string
	ETag            string
	NotStoredReason *model.NotStoredReason
	// RetryAt is nil unless the last download failed.
	RetryAt *time.Time
}

// IsDue is false for a file that is stored, over a limit or waiting for its next try.
func (f CTFdFile) IsDue(now time.Time) bool {
	return f.NotStoredReason != nil && f.NotStoredReason.CanPass() && (f.RetryAt == nil || !now.Before(*f.RetryAt))
}

// AttachmentID returns ErrNotFound when the challenge has no such file, and leaves out the deleted ones.
func (t *Tx) AttachmentID(challengeID string, source model.AttachmentSource, name string) (id string, err error) {
	err = t.row("SELECT id FROM attachments WHERE challenge_id = ? AND source = ? AND name = ? AND deleted_at IS NULL",
		challengeID, source, name).Scan(&id)
	return id, err
}

func (t *Tx) CreateAttachment(a model.Attachment) (id string, err error) {
	id = newID()
	return id, t.exec("INSERT INTO attachments (id, challenge_id, source, name) VALUES (?, ?, ?, ?)",
		id, a.ChallengeID, a.Source, a.Name)
}

// UpdateCTFdFile saves what a sync found out about the file, which is all but its versions.
func (t *Tx) UpdateCTFdFile(a model.Attachment) error {
	return t.exec(`UPDATE attachments SET external_path = ?, external_etag = ?, not_stored_reason = ?, download_failures = ?,
		download_retry_at = ?, removed = ? WHERE id = ?`,
		a.CTFdPath, textOrNull(a.CTFdETag), a.NotStoredReason, a.CTFdFailures, unixOrNull(a.CTFdRetryAt), a.Removed, a.ID)
}

// CTFdFiles returns the files of the competition that a sync has seen.
func (t *Tx) CTFdFiles(competitionID string) ([]CTFdFile, error) {
	return list(t, func(row scanner, f *CTFdFile) error {
		var retryAt sql.NullInt64
		err := row.Scan(&f.ChallengeID, &f.PreviousURL, &f.Path, &f.ETag, &f.NotStoredReason, &retryAt)
		f.RetryAt = timeOrNil(retryAt)
		return err
	}, `SELECT coalesce(h.external_id, h.previous_external_id), coalesce(h.previous_platform_url, ''), a.external_path,
			coalesce(a.external_etag, ''), a.not_stored_reason, a.download_retry_at
		FROM attachments a JOIN challenges h ON h.id = a.challenge_id
		WHERE h.competition_id = ? AND a.external_path IS NOT NULL AND coalesce(h.external_id, h.previous_external_id) IS NOT NULL`,
		competitionID)
}

// MissesCTFdFiles is true while a later download can bring a file that CTFd shows.
func (t *Tx) MissesCTFdFiles(competitionID string) (misses bool, err error) {
	err = t.row(`SELECT EXISTS (SELECT 1 FROM attachments a JOIN challenges h ON h.id = a.challenge_id
		WHERE h.competition_id = ? AND h.external_id IS NOT NULL AND NOT h.locked AND h.missing_on_platform_since IS NULL
			AND a.external_path IS NOT NULL AND NOT a.removed
			AND a.not_stored_reason IN (?, ?, ?))`, competitionID,
		model.NotStoredPending, model.NotStoredAddressNotAllowed, model.NotStoredDownloadFailed).Scan(&misses)
	return misses, err
}

// AddAttachmentVersion numbers the versions of an attachment from 1. The file is stored with it, and listed again.
func (t *Tx) AddAttachmentVersion(attachmentID string, v model.AttachmentVersion) (version int64, err error) {
	err = t.row(`INSERT INTO attachment_versions (attachment_id, version, sha256, size, user_id, agent_id, system, at)
		VALUES (?1, (SELECT coalesce(max(version), 0) + 1 FROM attachment_versions WHERE attachment_id = ?1), ?2, ?3, ?4, ?5, ?6, ?7)
		RETURNING version`,
		attachmentID, v.SHA256, v.Size, textOrNull(v.Actor.User.ID), v.Actor.ClientID(), textOrNull(string(v.Actor.System)),
		v.At.Unix()).Scan(&version)
	if err != nil {
		return 0, err
	}
	// A sync would remove a file again whose path CTFd does not list.
	return version, t.exec(`UPDATE attachments SET not_stored_reason = NULL, removed = 0, external_etag = NULL,
		download_failures = 0, download_retry_at = NULL, external_path = iif(removed, NULL, external_path) WHERE id = ?`, attachmentID)
}

// DeleteAttachment keeps the file and its versions until PurgeAttachment.
func (t *Tx) DeleteAttachment(attachmentID, userID string) error {
	return t.execOne("UPDATE attachments SET deleted_at = ?, deleted_by = ? WHERE id = ? AND deleted_at IS NULL",
		t.now.Unix(), userID, attachmentID)
}

func (t *Tx) RestoreAttachment(attachmentID string) error {
	return t.execOne("UPDATE attachments SET deleted_at = NULL, deleted_by = NULL WHERE id = ? AND deleted_at IS NOT NULL",
		attachmentID)
}

// PurgeAttachment removes a deleted file and releases its content.
func (t *Tx) PurgeAttachment(attachmentID string) error {
	hashes, err := list(t, scanString, "SELECT DISTINCT sha256 FROM attachment_versions WHERE attachment_id = ?", attachmentID)
	if err != nil {
		return err
	}
	if err := t.release(hashes); err != nil {
		return err
	}
	return t.execOne("DELETE FROM attachments WHERE id = ? AND deleted_at IS NOT NULL", attachmentID)
}

func (t *Tx) AttachmentsDeletedBy(at time.Time) ([]string, error) {
	return list(t, scanString, "SELECT id FROM attachments WHERE deleted_at <= ?", at.Unix())
}

func (t *Tx) Attachment(attachmentID string) (attachment model.Attachment, err error) {
	if err = scanAttachment(t.row(selectAttachments+"WHERE a.id = ?", attachmentID), &attachment); err != nil {
		return attachment, err
	}
	versions, err := list(t, scanAttachmentVersion, selectAttachmentVersions+
		"WHERE v.attachment_id = ? ORDER BY v.version", attachmentID)
	for _, version := range versions {
		attachment.Versions = append(attachment.Versions, version.AttachmentVersion)
	}
	return attachment, err
}

// Attachments returns the files from the organizers first, each group by name, without the removed ones.
func (t *Tx) Attachments(challengeID string) ([]model.Attachment, error) {
	attachments, err := t.attachments("NOT a.removed", challengeID)
	now := t.Now()
	return slices.DeleteFunc(attachments, func(a model.Attachment) bool { return a.IsExpired(now) }), err
}

// FilesOfOrganizers returns the removed ones too.
func (t *Tx) FilesOfOrganizers(challengeID string) ([]model.Attachment, error) {
	return t.attachments("a.source = 'challenge'", challengeID)
}

// attachments takes a condition on the attachment a.
func (t *Tx) attachments(condition, challengeID string) ([]model.Attachment, error) {
	attachments, err := list(t, scanAttachment, selectAttachments+
		"WHERE a.challenge_id = ? AND "+condition+" ORDER BY a.source, a.name COLLATE NOCASE, a.id", challengeID)
	if err != nil || len(attachments) == 0 {
		return attachments, err
	}
	versions, err := list(t, scanAttachmentVersion, selectAttachmentVersions+
		"WHERE a.challenge_id = ? AND "+condition+" ORDER BY v.version", challengeID)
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

// AttachmentSizes has one entry for each content of the team.
func (t *Tx) AttachmentSizes(teamID string) ([]int64, error) {
	return list(t, func(row scanner, size *int64) error { return row.Scan(size) },
		"SELECT size FROM (SELECT DISTINCT v.sha256, v.size "+contentOfTeam+")", teamID)
}

// storedContent is every content that a challenge holds, as files and as pictures of its text,
// every logo of a competition, which has no challenge_id, and every profile picture, which has neither ID
// and therefore counts towards no team.
// It is the one list of what refers to content; Snapshot names the holders apart, for an older database too.
const storedContent = `(SELECT a.challenge_id, h.competition_id, v.sha256, v.size FROM attachment_versions v
	JOIN attachments a ON a.id = v.attachment_id JOIN challenges h ON h.id = a.challenge_id
	UNION ALL SELECT p.challenge_id, h.competition_id, p.sha256, p.size FROM challenge_pictures p
	JOIN challenges h ON h.id = p.challenge_id WHERE p.sha256 IS NOT NULL
	UNION ALL SELECT NULL, id, logo_sha256, logo_size FROM competitions WHERE logo_sha256 IS NOT NULL
	UNION ALL SELECT NULL, NULL, picture_sha256, picture_size FROM users WHERE picture_sha256 IS NOT NULL)`

const contentOfTeam = `FROM ` + storedContent + ` v
	JOIN competitions c ON c.id = v.competition_id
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

// HasContent is true while anything of any team has the content.
func (t *Tx) HasContent(sha256 string) (has bool, err error) {
	err = t.row("SELECT EXISTS (SELECT 1 FROM "+storedContent+" WHERE sha256 = ?)", sha256).Scan(&has)
	return has, err
}

func (t *Tx) Content() (hashes []string, err error) {
	return list(t, scanString, "SELECT DISTINCT sha256 FROM "+storedContent)
}

// ReleasedContent returns what the attachments and pictures held that this transaction deleted. Other attachments can still hold it.
func (t *Tx) ReleasedContent() []string { return t.releasedContent }

// release lists the content with the deletion of its rows, so that a start removes what this run does not.
func (t *Tx) release(hashes []string) error {
	t.releasedContent = append(t.releasedContent, hashes...)
	for _, hash := range hashes {
		if err := t.exec("INSERT OR IGNORE INTO released_content (sha256) VALUES (?)", hash); err != nil {
			return err
		}
	}
	return nil
}

// ListedContent returns the released content that may still have a file.
func (t *Tx) ListedContent() ([]string, error) {
	return list(t, scanString, "SELECT sha256 FROM released_content")
}

func (t *Tx) UnlistContent(sha256 string) error {
	return t.exec("DELETE FROM released_content WHERE sha256 = ?", sha256)
}

// releaseContent takes a condition on the holder v of storedContent.
func (t *Tx) releaseContent(condition, id string) error {
	hashes, err := list(t, scanString, "SELECT DISTINCT v.sha256 FROM "+storedContent+" v WHERE "+condition, id)
	if err != nil {
		return err
	}
	return t.release(hashes)
}

func scanString(row scanner, value *string) error { return row.Scan(value) }

func scanAttachment(row scanner, a *model.Attachment) error {
	a.Versions = []model.AttachmentVersion{}
	var retryAt, deletedAt sql.NullInt64
	var userID, userName sql.NullString
	var uploaderID *string
	err := row.Scan(&a.ID, &a.ChallengeID, &a.Source, &a.Name, &a.CTFdPath, &a.NotStoredReason, &a.CTFdETag,
		&a.CTFdFailures, &retryAt, &a.Removed, &deletedAt, &userID, &userName, &uploaderID)
	a.CTFdRetryAt = timeOrNil(retryAt)
	if deletedAt.Valid {
		at := time.Unix(deletedAt.Int64, 0).UTC()
		a.Deletion = &model.AttachmentDeletion{
			By: model.UserIdentity{ID: userID.String, Name: userName.String}, At: at,
			PurgedAt: at.Add(model.DeletionRetention), UploaderID: uploaderID,
		}
	}
	return err
}

type attachmentVersion struct {
	attachmentID string
	model.AttachmentVersion
}

func scanAttachmentVersion(row scanner, v *attachmentVersion) error {
	var at int64
	var image imageColumns
	err := row.Scan(&v.attachmentID, &v.Version, &v.SHA256, &v.Size,
		&v.Actor.User.ID, &v.Actor.User.Name, clientColumn{&v.Actor}, &v.Actor.System, &at,
		&image.format, &image.width, &image.height)
	v.At = time.Unix(at, 0).UTC()
	v.Image = image.image()
	return err
}
