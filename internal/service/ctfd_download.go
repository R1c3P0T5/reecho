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
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	concurrentDownloads     = 4
	ctfdDownloadIdleTimeout = 30 * time.Second
	maxSyncDownloadBytes    = 1 << 30
)

// downloadPolicy bounds the downloads of one sync, for which the text of the challenges waits.
type downloadPolicy struct {
	// requested is a sync that someone waits for. It also asks for the files that are stored or over a limit,
	// to find one that was overwritten under its path, and for those whose next try is not due.
	requested bool
	// No download starts after startWithin or after maxBytes, and all end after total.
	startWithin, total time.Duration
	// The downloads that run when a sync reaches maxBytes still end, so it can store concurrentDownloads files more.
	maxBytes int64
	// pictureTime is for all the pictures of the text, after the files.
	pictureTime time.Duration
	// cutOff is the reason for a file that takes longer.
	cutOff model.NotStoredReason
}

var (
	// At 100 MiB in 3 minutes, a file needs about 600 KiB/s.
	scheduledDownloads = downloadPolicy{
		startWithin: time.Minute, total: 3 * time.Minute, maxBytes: maxSyncDownloadBytes, cutOff: model.NotStoredDownloadFailed,
		pictureTime: time.Minute,
	}
	// The scheduled sync that follows a requested one downloads the rest.
	requestedDownloads = downloadPolicy{
		requested: true, startWithin: 20 * time.Second, total: 20 * time.Second, maxBytes: maxSyncDownloadBytes,
		cutOff: model.NotStoredPending, pictureTime: 10 * time.Second,
	}
)

type ctfdFileKey struct {
	challengeID string
	path        string
}

// fileDownload is how the download of one file ended.
type fileDownload struct {
	// content is nil when nothing new was received, and reason then says why, unless CTFd still has the stored content.
	content *blob.Upload
	etag    string
	reason  model.NotStoredReason
}

type fileDownloads struct {
	files map[ctfdFileKey]fileDownload
	// unfinished is true when the next sync can go on at once.
	unfinished bool
	// retryAfter is the wait that CTFd asked for, or 0.
	retryAfter time.Duration
	// rateLimited is true when CTFd itself answered that there were too many requests.
	rateLimited bool
}

func (d fileDownloads) uploads() (uploads []*blob.Upload) {
	for _, file := range d.files {
		if file.content != nil {
			uploads = append(uploads, file.content)
		}
	}
	return uploads
}

func (d fileDownloads) discard() {
	for _, upload := range d.uploads() {
		upload.Discard()
	}
}

func (d fileDownloads) committed() (hashes []string) {
	for _, upload := range d.uploads() {
		if upload.Committed() {
			hashes = append(hashes, upload.Hash.String())
		}
	}
	return hashes
}

type wantedFile struct {
	key  ctfdFileKey
	file ctfd.File
	etag string
	// before is nil for a file that is new or stored.
	before *model.NotStoredReason
}

// wantedFiles goes by the path of a file: CTFd gives every upload a new one, and only an upload that names a path
// overwrites its content. The files that are not stored come first.
func (s *Service) wantedFiles(
	ctx context.Context, source model.PlatformConnection, snapshot ctfd.Snapshot, now time.Time, policy downloadPolicy,
) (wanted []wantedFile, room *downloadRoom, err error) {
	known := map[ctfdFileKey]store.CTFdFile{}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		competition, err := tx.Competition(source.CompetitionID)
		if err != nil {
			return err
		}
		sizes, err := tx.AttachmentSizes(competition.TeamID)
		if err != nil {
			return err
		}
		room = newDownloadRoom(sizes, s.maxTeamAttachmentBytes)
		files, err := tx.CTFdFiles(source.CompetitionID)
		for _, file := range files {
			if file.PreviousURL == "" || sameCTFd(file.PreviousURL, source.URL) {
				known[ctfdFileKey{file.ChallengeID, file.Path}] = file
			}
		}
		return err
	})
	if err != nil {
		return nil, nil, err
	}
	var stored []wantedFile
	for _, challenge := range snapshot.Challenges {
		if challenge.Detail == nil {
			continue
		}
		for _, file := range remoteFiles(challenge.Detail.Files) {
			key := ctfdFileKey{challenge.ID, file.Path}
			before, isKnown := known[key]
			if isKnown && !policy.requested && !before.IsDue(now) {
				continue
			}
			next := wantedFile{key: key, file: file, etag: before.ETag, before: before.NotStoredReason}
			if isKnown && next.before == nil {
				stored = append(stored, next)
			} else {
				wanted = append(wanted, next)
			}
		}
	}
	return append(wanted, stored...), room, nil
}

// downloadRoom keeps the downloads of one sync to the quota of the team as far as their length is known.
// The transaction that stores them decides, because it also knows their content.
type downloadRoom struct {
	mu             sync.Mutex
	used, maxBytes int64
	// Content of a size that the team has can be the same content, which takes no bytes.
	sizes map[int64]bool
}

func newDownloadRoom(sizes []int64, maxBytes int64) *downloadRoom {
	room := &downloadRoom{maxBytes: maxBytes, sizes: map[int64]bool{}}
	for _, size := range sizes {
		room.used += size
		room.sizes[size] = true
	}
	return room
}

func (r *downloadRoom) reserve(size int64) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	if !r.sizes[size] && r.used+max(size, 0) > r.maxBytes {
		return false
	}
	r.used += max(size, 0)
	return true
}

func (r *downloadRoom) release(size int64) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.used -= max(size, 0)
}

// settle replaces the size that was reserved with the one that arrived.
func (r *downloadRoom) settle(reserved, received int64) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.used += received - max(reserved, 0)
	r.sizes[received] = true
}

// downloadFiles returns an error only when ctx ends or the server itself fails. The caller discards the downloads.
func (s *Service) downloadFiles(
	ctx context.Context, source model.PlatformConnection, from ctfd.Source, snapshot ctfd.Snapshot, now time.Time, policy downloadPolicy,
) (fileDownloads, error) {
	run := &downloadRun{downloads: fileDownloads{files: map[ctfdFileKey]fileDownload{}}}
	wanted, room, err := s.wantedFiles(ctx, source, snapshot, now, policy)
	if err != nil || len(wanted) == 0 {
		return run.downloads, err
	}
	if !s.files.HasSpace() {
		run.ended = true
		run.leave(wanted)
		return run.downloads, nil
	}
	lastStart := time.Now().Add(policy.startWithin)
	limited, cancel := context.WithTimeout(ctx, policy.total)
	defer cancel()

	var running sync.WaitGroup
	slots := make(chan struct{}, concurrentDownloads)
	for i, next := range wanted {
		slots <- struct{}{}
		if limited.Err() != nil || time.Now().After(lastStart) || run.isOver(policy.maxBytes) {
			run.leave(wanted[i:])
			break
		}
		running.Go(func() {
			defer func() { <-slots }()
			defer func() {
				if cause := recover(); cause != nil {
					run.stop(fmt.Errorf("download a file of CTFd challenge %s panicked, %v", next.key.challengeID, cause))
				}
			}()
			file, failure := s.downloadFile(limited, from, next, room, policy)
			run.add(next.key, file, failure)
		})
	}
	running.Wait()
	if err := errors.Join(run.serverFailure, ctx.Err()); err != nil {
		run.downloads.discard()
		return fileDownloads{}, err
	}
	if run.failures > 0 {
		log.Warn("sync", "download %d files of competition %s failed, first: %v",
			run.failures, source.CompetitionID, run.firstFailure)
	}
	// A CTFd that never finishes a file must not be read without a pause.
	run.downloads.unfinished = run.downloads.unfinished && (run.received > 0 || policy.requested)
	return run.downloads, nil
}

// downloadRun collects what the downloads of one sync bring.
type downloadRun struct {
	mu              sync.Mutex
	downloads       fileDownloads
	received, bytes int64
	failures        int
	firstFailure    error
	// ended is set by a failure that is about CTFd or the disk and not about the file.
	ended         bool
	serverFailure error
}

func (r *downloadRun) isOver(maxBytes int64) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.ended || r.serverFailure != nil || r.bytes >= maxBytes
}

// leave hands files to the next scheduled sync, which would not try one that is over a limit.
func (r *downloadRun) leave(files []wantedFile) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.downloads.unfinished = r.downloads.unfinished || !r.ended
	for _, file := range files {
		if file.before != nil && !file.before.CanPass() {
			r.downloads.files[file.key] = fileDownload{reason: model.NotStoredPending}
		}
	}
}

func (r *downloadRun) stop(serverFailure error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.serverFailure = serverFailure
}

func (r *downloadRun) add(key ctfdFileKey, file fileDownload, failure error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.downloads.files[key] = file
	if file.content != nil {
		r.received++
		r.bytes += file.content.Size
	}
	if failure == nil {
		return
	}
	if errors.Is(failure, blob.ErrLowSpace) {
		r.ended = true
		return
	}
	r.failures++
	if r.firstFailure == nil {
		r.firstFailure = failure
	}
	if remote, ok := errors.AsType[*ctfd.Error](failure); ok && remote.IsAboutServer() {
		r.ended = true
		r.downloads.retryAfter = max(r.downloads.retryAfter, remote.RetryAfter)
		r.downloads.rateLimited = r.downloads.rateLimited || remote.Reason == ctfd.RateLimited && !remote.Elsewhere
	}
	if errors.Is(failure, context.DeadlineExceeded) {
		r.downloads.unfinished = true
	}
}

// downloadFile returns the failure for the log too, which quotes no address.
func (s *Service) downloadFile(
	ctx context.Context, from ctfd.Source, wanted wantedFile, room *downloadRoom, policy downloadPolicy,
) (file fileDownload, failure error) {
	arriving, err := s.ctfd.Download(ctx, from, wanted.file, wanted.etag)
	if errors.Is(err, ctfd.ErrNotModified) {
		return fileDownload{}, nil
	}
	if err == nil {
		defer func() { _ = arriving.Close() }()
		reserved := arriving.Length
		if !room.reserve(reserved) {
			if wanted.etag == "" {
				return fileDownload{reason: model.NotStoredQuotaExceeded}, nil
			}
			// The stored file was overwritten, which only the transaction can tell.
			reserved = 0
		}
		var content *blob.Upload
		if content, err = s.files.Receive(arriving, s.maxAttachmentBytes); err == nil {
			room.settle(reserved, content.Size)
			return fileDownload{content: content, etag: arriving.ETag}, nil
		}
		room.release(reserved)
	}
	remote, isRemote := errors.AsType[*ctfd.Error](err)
	switch {
	case errors.Is(err, blob.ErrLowSpace):
		return fileDownload{reason: model.NotStoredPending}, err
	case errors.Is(err, blob.ErrTooLarge), isRemote && remote.Reason == ctfd.TooLarge:
		return fileDownload{reason: model.NotStoredTooLarge}, err
	case isRemote && remote.Reason == ctfd.AddressNotAllowed:
		return fileDownload{reason: model.NotStoredAddressNotAllowed}, err
	case errors.Is(err, context.DeadlineExceeded):
		return fileDownload{reason: policy.cutOff}, err
	}
	return fileDownload{reason: model.NotStoredDownloadFailed}, err
}
