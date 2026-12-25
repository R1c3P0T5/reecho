package service

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/raster"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	// The count includes the pictures of earlier versions of the text.
	maxChallengePictures = 30
	maxPictureFailures   = 5
	pictureTimeout       = 20 * time.Second
)

// fetchedPicture is how one address ended.
type fetchedPicture struct {
	// upload is nil for content that was stored before and for a failure.
	upload *blob.Upload
	image  *raster.Image
	record store.PictureRecord
}

// pictureDownloads holds what a sync saves, by the CTFd ID of the challenge.
type pictureDownloads struct {
	ofChallenge map[string][]string
	byAddress   map[string]*fetchedPicture
	room        *downloadRoom
}

func (d pictureDownloads) uploads() (uploads []*blob.Upload) {
	for _, picture := range d.byAddress {
		if picture.upload != nil {
			uploads = append(uploads, picture.upload)
		}
	}
	return uploads
}

func (d pictureDownloads) discard() {
	for _, upload := range d.uploads() {
		upload.Discard()
	}
}

func (d pictureDownloads) committed() (hashes []string) {
	for _, upload := range d.uploads() {
		if upload.Committed() {
			hashes = append(hashes, upload.Hash.String())
		}
	}
	return hashes
}

// wantedPictures finds the addresses without a stored picture whose try is due.
// The record of an address tells the failures so far, or the content that another challenge has.
func (s *Service) wantedPictures(
	ctx context.Context, competitionID string, snapshot ctfd.Snapshot, now time.Time,
) (wanted pictureDownloads, order []string, err error) {
	var records []store.PictureRecord
	var room *downloadRoom
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		competition, err := tx.Competition(competitionID)
		if err != nil {
			return err
		}
		sizes, err := tx.AttachmentSizes(competition.TeamID)
		if err != nil {
			return err
		}
		room = newDownloadRoom(sizes, s.maxTeamAttachmentBytes)
		records, err = tx.CTFdPictures(competitionID)
		return err
	})
	if err != nil {
		return pictureDownloads{}, nil, err
	}
	type key struct {
		challengeID string
		address     string
	}
	known, count := map[key]store.PictureRecord{}, map[string]int{}
	stored, failed := map[string]store.PictureRecord{}, map[string]store.PictureRecord{}
	for _, record := range records {
		known[key{record.CTFdID, record.Address}] = record
		count[record.CTFdID]++
		if record.SHA256 != "" {
			stored[record.Address] = record
		} else if record.Failures > failed[record.Address].Failures {
			failed[record.Address] = record
		}
	}
	wanted = pictureDownloads{ofChallenge: map[string][]string{}, byAddress: map[string]*fetchedPicture{}, room: room}
	for _, remote := range snapshot.Challenges {
		if remote.Detail == nil {
			continue
		}
		for _, address := range pictureAddresses(textsOf(withRemote(model.Challenge{}, remote))...) {
			record, isKnown := known[key{remote.ID, address}]
			if !isKnown && count[remote.ID] >= maxChallengePictures || record.SHA256 != "" {
				continue
			}
			before, isStored := stored[address]
			if !isStored {
				before = failed[address]
				if before.Failures >= maxPictureFailures || before.RetryAt != nil && before.RetryAt.After(now) {
					continue
				}
			}
			if !isKnown {
				count[remote.ID]++
			}
			wanted.ofChallenge[remote.ID] = append(wanted.ofChallenge[remote.ID], address)
			if wanted.byAddress[address] == nil {
				before.Address = address
				wanted.byAddress[address] = &fetchedPicture{record: before}
				if !isStored {
					order = append(order, address)
				}
			}
		}
	}
	return wanted, order, nil
}

// downloadPictures returns an error only when ctx ends or the database fails, never for a picture.
// An address that it does not reach is left for the next sync. The caller discards the downloads.
// isCTFdBusy starts with whether CTFd refused the files for their number.
func (s *Service) downloadPictures(
	ctx context.Context, source model.PlatformConnection, from ctfd.Source, snapshot ctfd.Snapshot, now time.Time, policy downloadPolicy,
	isCTFdBusy bool,
) (pictureDownloads, error) {
	downloads, order, err := s.wantedPictures(ctx, source.CompetitionID, snapshot, now)
	if err != nil {
		return pictureDownloads{}, err
	}
	limited, cancel := context.WithTimeout(ctx, policy.pictureTime)
	defer cancel()

	var (
		running      sync.WaitGroup
		mu           sync.Mutex
		bytes        int64
		failures     int
		firstFailure error
	)
	slots := make(chan struct{}, concurrentDownloads)
	for i, address := range order {
		slots <- struct{}{}
		mu.Lock()
		stop, skip := bytes >= policy.maxBytes, isCTFdBusy && from.Serves(address)
		mu.Unlock()
		if stop || limited.Err() != nil || !s.files.HasSpace() {
			mu.Lock()
			for _, left := range order[i:] {
				delete(downloads.byAddress, left)
			}
			mu.Unlock()
			break
		}
		if skip {
			mu.Lock()
			delete(downloads.byAddress, address)
			mu.Unlock()
			<-slots
			continue
		}
		mu.Lock()
		picture := downloads.byAddress[address]
		mu.Unlock()
		running.Go(func() {
			defer func() { <-slots }()
			started := time.Now()
			failure := s.downloadPicture(limited, from, picture, downloads.room)
			mu.Lock()
			defer mu.Unlock()
			switch {
			case failure == nil:
				bytes += picture.upload.Size
				return
			// The room on the disk ended, or the time of the sync before the picture had a fair part of it.
			case errors.Is(failure, blob.ErrLowSpace) || limited.Err() != nil && time.Since(started) < policy.pictureTime/2:
				delete(downloads.byAddress, picture.record.Address)
				return
			}
			picture.record.RetryAt = new(now.Add(backoff(syncInterval(source), picture.record.Failures)))
			picture.record.Failures++
			if remote, ok := errors.AsType[*ctfd.Error](failure); ok && remote.IsAboutServer() && !remote.Elsewhere {
				isCTFdBusy = true
			}
			if failures++; firstFailure == nil {
				firstFailure = failure
			}
		})
	}
	running.Wait()
	if err := ctx.Err(); err != nil {
		downloads.discard()
		return pictureDownloads{}, err
	}
	if failures > 0 {
		log.Warn("ctfd", "download pictures of competition %s failed, count %d, first: %v",
			source.CompetitionID, failures, firstFailure)
	}
	return downloads, nil
}

// downloadPicture quotes no address in its failure.
func (s *Service) downloadPicture(
	ctx context.Context, from ctfd.Source, picture *fetchedPicture, room *downloadRoom,
) (failure error) {
	defer func() {
		if cause := recover(); cause != nil {
			failure = fmt.Errorf("download panicked, %v", cause)
		}
	}()
	limited, cancel := context.WithTimeout(ctx, pictureTimeout)
	defer cancel()
	arriving, err := s.ctfd.Picture(limited, from, picture.record.Address)
	if err != nil {
		return err
	}
	defer func() { _ = arriving.Close() }()
	reserved := arriving.Length
	if !room.reserve(reserved) {
		return ErrQuotaExceeded
	}
	upload, err := s.files.Receive(arriving, min(raster.MaxBytes, s.maxAttachmentBytes))
	if err != nil {
		room.release(reserved)
		return err
	}
	image, err := readUploadedImage(upload)
	if err == nil && image == nil {
		err = errors.New("the content is not a picture that can be shown")
	}
	if err != nil {
		upload.Discard()
		room.release(reserved)
		return err
	}
	room.settle(reserved, upload.Size)
	picture.upload, picture.image = upload, image
	picture.record.SHA256, picture.record.Size = upload.Hash.String(), upload.Size
	return nil
}

// savePictures returns the number of pictures that the challenge got.
func savePictures(
	tx *store.Tx, storage *teamStorage, challengeID string, ctfdID string, downloads pictureDownloads, now time.Time,
	interval time.Duration,
) (stored int, err error) {
	for _, address := range downloads.ofChallenge[ctfdID] {
		picture := downloads.byAddress[address]
		if picture == nil {
			continue
		}
		record := picture.record
		if record.SHA256 != "" {
			// Content that was stored before can have gone since, with its last challenge.
			has, err := tx.HasContent(record.SHA256)
			if err != nil {
				return 0, err
			}
			if picture.upload == nil && !has {
				continue
			}
			switch err := storage.admitContent(tx, record.SHA256, record.Size); {
			case errors.Is(err, ErrQuotaExceeded):
				record = store.PictureRecord{
					Address: address, Failures: record.Failures + 1, RetryAt: new(now.Add(backoff(interval, record.Failures))),
				}
			case err != nil:
				return 0, err
			default:
				record.Failures, record.RetryAt = 0, nil
				stored++
			}
		}
		if err := tx.SavePicture(challengeID, record); err != nil {
			return 0, err
		}
		if picture.image != nil && record.SHA256 != "" {
			if err := tx.SaveContentImage(record.SHA256, picture.image); err != nil {
				return 0, err
			}
		}
	}
	return stored, nil
}
