package store

import (
	"database/sql"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/raster"
)

// StoredContent is one content that attachments share.
type StoredContent struct {
	SHA256 string
	Size   int64
}

// ContentWithoutImage returns content of attachments whose header SaveContentImage has not described.
func (t *Tx) ContentWithoutImage() ([]StoredContent, error) {
	return list(t, func(row scanner, c *StoredContent) error { return row.Scan(&c.SHA256, &c.Size) },
		`SELECT DISTINCT v.sha256, v.size FROM attachment_versions v
		WHERE NOT EXISTS (SELECT 1 FROM content_images i WHERE i.sha256 = v.sha256)`)
}

// SaveContentImage takes nil for content that is no picture to show. It ignores content that no challenge has.
func (t *Tx) SaveContentImage(sha256 string, image *raster.Image) error {
	var format, width, height any
	if image != nil {
		format, width, height = string(image.Format), image.Width, image.Height
	}
	return t.exec(`INSERT OR IGNORE INTO content_images (sha256, format, width, height)
		SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM attachment_versions WHERE sha256 = ?1)
			OR EXISTS (SELECT 1 FROM challenge_pictures WHERE sha256 = ?1)`,
		sha256, format, width, height)
}

func (t *Tx) DeleteContentImage(sha256 string) error {
	return t.exec("DELETE FROM content_images WHERE sha256 = ?", sha256)
}

// imageColumns scans the format, width and height of a content, which are NULL together.
type imageColumns struct {
	format        sql.NullString
	width, height sql.NullInt64
}

func (c imageColumns) image() *model.AttachmentImage {
	if !c.format.Valid {
		return nil
	}
	return &model.AttachmentImage{
		Format: raster.Format(c.format.String), Width: int(c.width.Int64), Height: int(c.height.Int64),
	}
}
