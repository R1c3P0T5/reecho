package store

import "github.com/R1c3P0T5/reecho/internal/raster"

// Picture is nil for a user without a profile picture.
func (t *Tx) Picture(userID string) (sha256 *string, err error) {
	err = t.row("SELECT picture_sha256 FROM users WHERE id = ?", userID).Scan(&sha256)
	return sha256, err
}

// SetPicture releases the former content. A nil sha256 leaves the user without a picture.
func (t *Tx) SetPicture(userID string, sha256 *string, size *int64) error {
	former, err := t.Picture(userID)
	if err != nil {
		return err
	}
	if former != nil {
		if err := t.release([]string{*former}); err != nil {
			return err
		}
	}
	return t.execOne("UPDATE users SET picture_sha256 = ?, picture_size = ? WHERE id = ?", sha256, size, userID)
}

// PictureImage returns ErrNotFound unless the content is the profile picture of the user.
func (t *Tx) PictureImage(userID, sha256 string) (image raster.Image, err error) {
	err = t.row(`SELECT i.format, i.width, i.height FROM users u
		JOIN content_images i ON i.sha256 = u.picture_sha256 AND i.format IS NOT NULL
		WHERE u.id = ? AND u.picture_sha256 = ?`, userID, sha256).Scan(&image.Format, &image.Width, &image.Height)
	return image, err
}
