package service

import (
	"context"
	"io"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/raster"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// readImage returns nil for content that is no picture to show.
func readImage(content io.Reader, size int64) (*raster.Image, error) {
	image, ok, err := raster.Read(content, size)
	if err != nil || !ok {
		return nil, err
	}
	return &image, nil
}

// ReadStoredImages finds the pictures among files of an earlier server and of CTFd, in the background.
// Until then the web app shows their names.
func (s *Service) ReadStoredImages() {
	s.imageReads.Go(func() {
		if err := s.readStoredImages(s.running); err != nil && s.running.Err() == nil {
			log.Warn("attachment", "read stored pictures failed, %v", err)
		}
	})
}

func (s *Service) readStoredImages(ctx context.Context) error {
	var contents []store.StoredContent
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		contents, err = tx.ContentWithoutImage()
		return err
	})
	if err != nil {
		return err
	}
	for _, content := range contents {
		hash, _ := blob.ParseHash(content.SHA256)
		file, err := s.files.Open(hash)
		if err != nil {
			// A download of the file reports that its content is missing.
			continue
		}
		image, err := readImage(file, content.Size)
		_ = file.Close()
		if err != nil {
			// Without a row, the next start reads the file again.
			log.Warn("attachment", "read stored picture %s failed, %v", content.SHA256, err)
			continue
		}
		// One write for each, so that no other write waits for the files.
		if err := s.store.Write(ctx, func(tx *store.Tx) error {
			return tx.SaveContentImage(content.SHA256, image)
		}); err != nil {
			return err
		}
	}
	return nil
}
