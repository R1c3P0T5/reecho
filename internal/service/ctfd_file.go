package service

import (
	"errors"
	"fmt"
	"path"
	"slices"
	"strings"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// syncedFile is a file that CTFd lists, with what a sync found out about its content.
type syncedFile struct {
	path, name string
	// version is the content that CTFd has, or nil when it is not known or has not changed.
	version *model.AttachmentVersion
	etag    string
	// reason is empty when nobody tried to download the file.
	reason model.NotStoredReason
}

func syncedFiles(tx *store.Tx, remote ctfd.Challenge, downloads fileDownloads) (files []syncedFile) {
	for _, listed := range remoteFiles(remote.Detail.Files) {
		download := downloads.files[ctfdFileKey{remote.ID, listed.Path}]
		file := syncedFile{path: listed.Path, name: listed.Name, etag: download.etag, reason: download.reason}
		if download.content != nil {
			file.version = &model.AttachmentVersion{
				SHA256: download.content.Hash.String(), Size: download.content.Size, Actor: ctfdSync.author(), At: tx.Now(),
			}
		}
		files = append(files, file)
	}
	return files
}

// syncedFilesOf returns the files of a challenge that a sync added, as another challenge can take them over.
func syncedFilesOf(attachments []model.Attachment) (files []syncedFile) {
	for _, a := range attachments {
		if a.Removed || a.CTFdPath == nil {
			continue
		}
		file := syncedFile{path: *a.CTFdPath, name: a.Name, etag: a.CTFdETag}
		if a.NotStoredReason != nil {
			file.reason = *a.NotStoredReason
		} else {
			file.version = new(a.Current())
		}
		files = append(files, file)
	}
	return files
}

// syncedFileWriter saves the files of challenges in one transaction, after their content is in place.
type syncedFileWriter struct {
	storage *teamStorage
	// syncedAt and interval set the next try after a failed download.
	syncedAt time.Time
	interval time.Duration
}

// saveFiles makes the files from the organizers those that CTFd lists, and names each change for the revision.
// Files that never were on CTFd stay. fromOtherCTFd tells that a known path says nothing about the content.
func (w *syncedFileWriter) saveFiles(
	tx *store.Tx, challenge model.Challenge, files []syncedFile, fromOtherCTFd bool,
) (changes []string, err error) {
	attachments, err := tx.FilesOfOrganizers(challenge.ID)
	if err != nil {
		return nil, err
	}
	stored := make([]*model.Attachment, len(attachments))
	for i := range attachments {
		stored[i] = &attachments[i]
	}
	isListed := func(a *model.Attachment) bool {
		return a.CTFdPath != nil && slices.ContainsFunc(files, func(f syncedFile) bool { return f.path == *a.CTFdPath })
	}
	for _, file := range files {
		i := slices.IndexFunc(stored, func(a *model.Attachment) bool { return a.CTFdPath != nil && *a.CTFdPath == file.path })
		isKnown := i >= 0 && !fromOtherCTFd
		var name string
		if i < 0 {
			i, name = replacedFile(stored, file.name, isListed)
		}
		if i < 0 {
			added := model.Attachment{ChallengeID: challenge.ID, Source: model.SourceChallenge, Name: name, Removed: true}
			if added.ID, err = tx.CreateAttachment(added); err != nil {
				return nil, err
			}
			i, stored = len(stored), append(stored, &added)
		}
		changed, err := w.saveFile(tx, challenge, stored[i], file, isKnown)
		if err != nil {
			return nil, err
		}
		if changed {
			changes = append(changes, "file:"+stored[i].Name)
		}
	}
	for _, a := range stored {
		if a.CTFdPath == nil || a.Removed || isListed(a) {
			continue
		}
		a.Removed = true
		if err := tx.UpdateCTFdFile(*a); err != nil {
			return nil, err
		}
		changes = append(changes, "file:"+a.Name)
	}
	return changes, nil
}

// replacedFile finds the file that a new path replaces: the one with the same name that CTFd does not list.
// CTFd can list several files with one name, of which the later ones get a number.
func replacedFile(
	stored []*model.Attachment, name string, isListed func(*model.Attachment) bool,
) (index int, freeName string) {
	for number := 1; ; number++ {
		candidate := numberedName(name, number)
		index = slices.IndexFunc(stored, func(a *model.Attachment) bool { return a.Name == candidate })
		if index < 0 || !isListed(stored[index]) {
			return index, candidate
		}
	}
}

func numberedName(name string, number int) string {
	if number == 1 {
		return name
	}
	extension := path.Ext(name)
	suffix := fmt.Sprintf(" (%d)", number) + extension
	base := []rune(strings.TrimSuffix(name, extension))
	return string(base[:max(0, min(len(base), maxFileNameCharacters-len([]rune(suffix))))]) + suffix
}

// saveFile reports whether the current files of the challenge are others than before.
func (w *syncedFileWriter) saveFile(
	tx *store.Tx, challenge model.Challenge, a *model.Attachment, file syncedFile, isKnown bool,
) (changed bool, err error) {
	before := *a
	a.CTFdPath, a.Removed = &file.path, false
	reason := file.reason
	switch {
	case file.version != nil:
		reason = ""
		a.CTFdETag = file.etag
		if len(a.Versions) == 0 || a.Current().SHA256 != file.version.SHA256 {
			if reason, err = w.addVersion(tx, challenge.ID, a.ID, *file.version); err != nil {
				return false, err
			}
			changed = reason == ""
		}
	case isKnown && before.NotStoredReason == nil:
		// A recheck that failed says nothing about the stored content.
		reason = ""
	case reason == "" && isKnown:
		reason = *before.NotStoredReason
	case reason == "":
		reason = model.NotStoredPending
	}
	a.NotStoredReason = nil
	if reason != "" {
		a.NotStoredReason, a.CTFdETag = &reason, ""
	}
	w.setRetry(a, before, file, isKnown)
	if err := tx.UpdateCTFdFile(*a); err != nil {
		return false, err
	}
	if isKnown && !before.Removed && before.NotStoredReason != nil && reason == "" {
		return false, w.completeRevision(tx, challenge, *a, len(before.Versions), changed)
	}
	return changed || before.Removed || (before.NotStoredReason == nil) != (a.NotStoredReason == nil), nil
}

// completeRevision adds content that CTFd listed already, so the challenge did not change.
func (w *syncedFileWriter) completeRevision(
	tx *store.Tx, challenge model.Challenge, a model.Attachment, versions int, added bool,
) error {
	if added {
		versions++
	}
	if err := tx.CopyFileToRevision(challenge.ID, a.ID); err != nil {
		return err
	}
	return recordChallenge(tx, ctfdSync, challenge, model.EventAttachmentAdded, model.EventData{
		"attachment": a.ID, "version": versions, "name": a.Name,
	})
}

// setRetry lets the scheduled syncs wait longer after each failed download of the path.
func (w *syncedFileWriter) setRetry(a *model.Attachment, before model.Attachment, file syncedFile, isKnown bool) {
	a.CTFdFailures, a.CTFdRetryAt = 0, nil
	if a.NotStoredReason == nil {
		return
	}
	failures := 0
	if isKnown {
		failures = before.CTFdFailures
	}
	switch file.reason {
	case model.NotStoredDownloadFailed, model.NotStoredAddressNotAllowed:
		a.CTFdFailures, a.CTFdRetryAt = failures+1, new(w.syncedAt.Add(backoff(w.interval, failures)))
	case "":
		// The next try was not due.
		if isKnown {
			a.CTFdFailures, a.CTFdRetryAt = failures, before.CTFdRetryAt
		}
	}
}

// addVersion returns a reason when a limit keeps the content out.
func (w *syncedFileWriter) addVersion(
	tx *store.Tx, challengeID, attachmentID string, version model.AttachmentVersion,
) (model.NotStoredReason, error) {
	err := w.storage.admit(tx, challengeID, version.SHA256, version.Size)
	switch {
	case errors.Is(err, ErrQuotaExceeded):
		return model.NotStoredQuotaExceeded, nil
	case errors.Is(err, ErrTooManyAttachmentVersions):
		return model.NotStoredTooManyVersions, nil
	case err != nil:
		return "", err
	}
	_, err = tx.AddAttachmentVersion(attachmentID, version)
	return "", err
}

// remoteFiles leaves out a path that CTFd lists twice.
func remoteFiles(remote []ctfd.File) (files []ctfd.File) {
	seen := map[string]bool{}
	for _, file := range remote[:min(len(remote), maxFiles)] {
		file.Name, file.Path = remoteFileName(file.Name), cleanLine(file.Path, maxFilePathCharacters)
		if !seen[file.Path] {
			files = append(files, file)
		}
		seen[file.Path] = true
	}
	return files
}

func remoteFileName(name string) string {
	name = strings.NewReplacer("/", "_", `\`, "_").Replace(cleanLine(name, maxFileNameCharacters))
	if name, err := trimAttachmentName(name); err == nil {
		return name
	}
	return "file"
}
