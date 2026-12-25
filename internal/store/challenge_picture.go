package store

import (
	"database/sql"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// PictureRecord is what a sync knows about one picture address of a challenge.
type PictureRecord struct {
	// CTFdID is that of the challenge, which only CTFdPictures sets.
	CTFdID  string
	Address string
	// SHA256 is empty until the picture is stored.
	SHA256   string
	Size     int64
	Failures int
	RetryAt  *time.Time
}

// CTFdPictures returns those of the challenges that CTFd manages now.
func (t *Tx) CTFdPictures(competitionID string) ([]PictureRecord, error) {
	return list(t, func(row scanner, p *PictureRecord) error {
		var hash sql.NullString
		var size, retryAt sql.NullInt64
		err := row.Scan(&p.CTFdID, &p.Address, &hash, &size, &p.Failures, &retryAt)
		p.SHA256, p.Size, p.RetryAt = hash.String, size.Int64, timeOrNil(retryAt)
		return err
	}, `SELECT h.external_id, p.address, p.sha256, p.size, p.failures, p.retry_at FROM challenge_pictures p
		JOIN challenges h ON h.id = p.challenge_id WHERE h.competition_id = ? AND h.external_id IS NOT NULL`, competitionID)
}

// SavePicture never replaces a picture that is stored.
func (t *Tx) SavePicture(challengeID string, p PictureRecord) error {
	var hash, size, retryAt any
	if p.SHA256 != "" {
		hash, size = p.SHA256, p.Size
	}
	if p.RetryAt != nil {
		retryAt = p.RetryAt.Unix()
	}
	return t.exec(`INSERT INTO challenge_pictures (challenge_id, address, sha256, size, failures, retry_at)
		VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT DO UPDATE SET sha256 = excluded.sha256, size = excluded.size,
			failures = excluded.failures, retry_at = excluded.retry_at
		WHERE challenge_pictures.sha256 IS NULL`, challengeID, p.Address, hash, size, p.Failures, retryAt)
}

func (t *Tx) DeletePictures(challengeID string) error {
	hashes, err := list(t, scanString,
		"SELECT DISTINCT sha256 FROM challenge_pictures WHERE challenge_id = ? AND sha256 IS NOT NULL", challengeID)
	if err != nil {
		return err
	}
	if err := t.release(hashes); err != nil {
		return err
	}
	return t.exec("DELETE FROM challenge_pictures WHERE challenge_id = ?", challengeID)
}

// Pictures returns those that are stored.
func (t *Tx) Pictures(challengeID string) ([]model.ChallengePicture, error) {
	return list(t, func(row scanner, p *model.ChallengePicture) error {
		return row.Scan(&p.Address, &p.SHA256, &p.Format, &p.Width, &p.Height)
	}, `SELECT p.address, p.sha256, i.format, i.width, i.height FROM challenge_pictures p
		JOIN content_images i ON i.sha256 = p.sha256 AND i.format IS NOT NULL
		WHERE p.challenge_id = ? ORDER BY p.address`, challengeID)
}
