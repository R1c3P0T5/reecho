package store

import (
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// A revision of a sync has no user.
var revisionColumns = `r.version, r.changed, coalesce(u.id, ''), coalesce(u.name, ''), ` + clientOf("r") + `,
	coalesce(r.system, ''), r.at`

const revisionsWithUsers = ` FROM challenge_revisions r LEFT JOIN users u ON u.id = r.user_id `

// ChallengeVersionsBefore returns the versions below the number, newest first, without their content.
func (t *Tx) ChallengeVersionsBefore(challengeID string, number int64, limit int) ([]model.ChallengeVersion, error) {
	return list(t, func(row scanner, v *model.ChallengeVersion) error { return scanChallengeVersion(row, v) },
		"SELECT "+revisionColumns+revisionsWithUsers+
			"WHERE r.challenge_id = ? AND r.version < ? ORDER BY r.version DESC LIMIT ?", challengeID, number, limit)
}

// ChallengeRevision returns the version of the challenge with the number, or the current one for 0.
func (t *Tx) ChallengeRevision(challengeID string, version int64) (revision model.ChallengeRevision, err error) {
	var hints []byte
	err = scanChallengeVersion(t.row("SELECT "+revisionColumns+
		", r.name, r.category, r.author, r.description, r.connection, r.hints"+revisionsWithUsers+
		"WHERE r.challenge_id = ?1 AND (?2 = 0 OR r.version = ?2) ORDER BY r.version DESC LIMIT 1", challengeID, version),
		&revision.ChallengeVersion,
		&revision.Name, &revision.Category, &revision.Author, &revision.Description, &revision.Connection, &hints)
	if err != nil {
		return model.ChallengeRevision{}, err
	}
	if err := json.Unmarshal(hints, &revision.Hints); err != nil {
		return model.ChallengeRevision{}, err
	}
	revision.Files, err = t.revisionFiles(challengeID, revision.Version)
	return revision, err
}

func (t *Tx) revisionFiles(challengeID string, version int64) ([]model.RevisionFile, error) {
	return list(t, func(row scanner, f *model.RevisionFile) error {
		return row.Scan(&f.AttachmentID, &f.Name, &f.Version, &f.SHA256, &f.Size)
	}, `SELECT a.id, a.name, f.attachment_version, v.sha256, v.size
		FROM challenge_revision_files f
		JOIN attachments a ON a.id = f.attachment_id
		LEFT JOIN attachment_versions v ON v.attachment_id = f.attachment_id AND v.version = f.attachment_version
		WHERE f.challenge_id = ? AND f.version = ? ORDER BY a.name COLLATE NOCASE, a.id`, challengeID, version)
}

func scanChallengeVersion(row scanner, v *model.ChallengeVersion, more ...any) error {
	var changed []byte
	var at int64
	err := row.Scan(append([]any{
		&v.Version, &changed, &v.Actor.User.ID, &v.Actor.User.Name, clientColumn{&v.Actor}, &v.Actor.System, &at,
	}, more...)...)
	if err != nil {
		return err
	}
	v.At = time.Unix(at, 0).UTC()
	return json.Unmarshal(changed, &v.Changed)
}
