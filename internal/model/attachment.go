package model

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/raster"
)

type AttachmentSource string

const (
	// SourceChallenge is a file from the organizers, and part of the challenge.
	SourceChallenge AttachmentSource = "challenge"
	// SourceTeam is a file that the team made while it worked on the challenge.
	SourceTeam AttachmentSource = "team"
)

// NotStoredReason says why the content that CTFd lists now is not stored.
type NotStoredReason string

const (
	// NotStoredPending is a file that no sync has downloaded yet.
	NotStoredPending NotStoredReason = "pending"
	// NotStoredTooLarge, NotStoredQuotaExceeded and NotStoredTooManyVersions name the limit of an upload.
	NotStoredTooLarge        NotStoredReason = "too_large"
	NotStoredQuotaExceeded   NotStoredReason = "quota_exceeded"
	NotStoredTooManyVersions NotStoredReason = "too_many_versions"
	// NotStoredAddressNotAllowed is a file behind a refused address, such as an object storage at another private address than CTFd.
	NotStoredAddressNotAllowed NotStoredReason = "address_not_allowed"
	NotStoredDownloadFailed    NotStoredReason = "download_failed"
)

// CanPass is true when a later download can succeed though no limit has changed.
func (r NotStoredReason) CanPass() bool {
	switch r {
	case NotStoredPending, NotStoredAddressNotAllowed, NotStoredDownloadFailed:
		return true
	}
	return false
}

// Attachment is a file of a challenge with every version of its content.
type Attachment struct {
	ID          string              `json:"id"`
	ChallengeID string              `json:"-"`
	Source      AttachmentSource    `json:"source" enum:"challenge,team"`
	Name        string              `json:"name"`
	Versions    []AttachmentVersion `json:"versions" doc:"Oldest first. The last one is the current content. Empty while no content of a file on CTFd is stored"`
	// CTFdPath is nil for a file that no sync has seen on CTFd.
	CTFdPath        *string          `json:"external_path" doc:"Path on CTFd, without the token that a download there can need. Null for a file that is not from CTFd"`
	NotStoredReason *NotStoredReason `json:"not_stored_reason" enum:"pending,too_large,quota_exceeded,too_many_versions,address_not_allowed,download_failed" doc:"Why the content that CTFd has now is not stored, so that the versions are older content or none. Null when it is stored"`
	// CTFdETag is the tag of the content that a sync stored last, or empty.
	CTFdETag string `json:"-"`
	// CTFdFailures counts the failed downloads since the path was new, and CTFdRetryAt is when a scheduled sync tries again.
	CTFdFailures int        `json:"-"`
	CTFdRetryAt  *time.Time `json:"-"`
	// Removed is a file that CTFd no longer lists.
	Removed  bool                `json:"-"`
	Deletion *AttachmentDeletion `json:"deletion" doc:"Set while the file of the team is deleted and can be restored. It then lists no version. Null otherwise"`
}

type AttachmentDeletion struct {
	By       UserIdentity `json:"by"`
	At       time.Time    `json:"at"`
	PurgedAt time.Time    `json:"purged_at" doc:"When the file is permanently deleted"`
	// UploaderID is who may restore the file beside the captains.
	UploaderID *string `json:"uploader_id" doc:"The user who uploaded every version, or null"`
}

type AttachmentVersion struct {
	Version int64     `json:"version"`
	SHA256  string    `json:"sha256" doc:"In hexadecimal"`
	Size    int64     `json:"size" doc:"In bytes"`
	Actor   Actor     `json:"actor"`
	At      time.Time `json:"at"`
	// Image is nil for content that is no picture, or one that a browser should not decode.
	Image *AttachmentImage `json:"image" doc:"The size of a PNG, JPEG or GIF that the image route shows, in pixels, or null"`
}

type AttachmentImage struct {
	Format raster.Format `json:"-"`
	Width  int           `json:"width"`
	Height int           `json:"height"`
}

// Current is the newest version, or an empty one without any.
func (a Attachment) Current() AttachmentVersion {
	if len(a.Versions) == 0 {
		return AttachmentVersion{}
	}
	return a.Versions[len(a.Versions)-1]
}

// IsExpired is true for a deleted file that can no longer be restored.
func (a Attachment) IsExpired(now time.Time) bool {
	return a.Deletion != nil && !now.Before(a.Deletion.PurgedAt)
}
