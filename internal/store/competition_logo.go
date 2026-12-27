package store

import "github.com/R1c3P0T5/reecho/internal/raster"

// SetCompetitionLogo releases the former content. A nil sha256 leaves the competition without a logo.
func (t *Tx) SetCompetitionLogo(competitionID string, sha256 *string, size *int64) error {
	if err := t.releaseContent("v.challenge_id IS NULL AND v.competition_id = ?", competitionID); err != nil {
		return err
	}
	return t.execOne("UPDATE competitions SET logo_sha256 = ?, logo_size = ? WHERE id = ?", sha256, size, competitionID)
}

// CompetitionLogoImage returns ErrNotFound unless the content is the logo of the competition.
func (t *Tx) CompetitionLogoImage(competitionID, sha256 string) (image raster.Image, err error) {
	err = t.row(`SELECT i.format, i.width, i.height FROM competitions c
		JOIN content_images i ON i.sha256 = c.logo_sha256 AND i.format IS NOT NULL
		WHERE c.id = ? AND c.logo_sha256 = ?`, competitionID, sha256).Scan(&image.Format, &image.Width, &image.Height)
	return image, err
}
