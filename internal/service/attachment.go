package service

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/raster"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	MaxAttachmentBytes               = 100 << 20
	maxTeamAttachmentBytes           = 10 << 30
	maxAttachmentVersionsOfChallenge = 500
	// Bounds the disk space of uploads that no quota counts yet.
	maxUploadsOfUser = 8
	// Other writes wait while content is removed.
	maxRemovalsPerWrite = 200
)

var (
	ErrFileTooLarge          = fmt.Errorf("a file can have at most %d MiB", MaxAttachmentBytes>>20)
	ErrQuotaExceeded         = fmt.Errorf("the files of a team can take at most %d GiB together", maxTeamAttachmentBytes>>30)
	ErrInvalidAttachmentName = fmt.Errorf(
		"the file name must have 1 to %d characters, a visible one among them, and no slashes, line breaks or control characters",
		maxFileNameCharacters)
	ErrTooManyUploads            = fmt.Errorf("an account can have at most %d uploads in progress", maxUploadsOfUser)
	ErrInvalidAttachmentSource   = errors.New("the source must be challenge or team")
	ErrDeleteOrganizerFile       = errors.New("a file from the organizers cannot be deleted")
	ErrFileNamedByWriteup        = errors.New("the current writeup of the challenge refers to this file")
	ErrFileNameTaken             = errors.New("a file with this name already exists")
	ErrTooManyAttachmentVersions = fmt.Errorf(
		"the files of a challenge can have at most %d versions together", maxAttachmentVersionsOfChallenge)
)

// AttachmentUpload is one upload to a challenge, from the first permission check to the attachment. Close ends it.
type AttachmentUpload struct {
	service     *Service
	actor       Actor
	challengeID string
	name        string
	content     *blob.Upload
	image       *raster.Image
	// isImageUnread keeps a failed read from being stored as content that is no picture.
	isImageUnread bool
	// spendCode is nil for an upload without a transfer code.
	spendCode func() bool
	// FirstVersion tells that the file was chosen together with the new challenge, and is sent after it.
	FirstVersion bool
}

// Name is empty before the content is received, unless a transfer code has set it.
func (u *AttachmentUpload) Name() string { return u.name }

// AttachmentContent is one version of an attachment. The reader closes the content.
type AttachmentContent struct {
	Name string
	At   time.Time
	// Hash is the SHA-256 of the content in hexadecimal.
	Hash    string
	Image   *model.AttachmentImage
	Content io.ReadSeekCloser
}

// StartUpload checks the actor before the caller reads anything of the upload.
func (s *Service) StartUpload(ctx context.Context, actor Actor, challengeID string) (*AttachmentUpload, error) {
	err := s.store.Read(ctx, func(tx *store.Tx) error {
		_, err := authorizeChallenge(tx, actor, editChallenges, challengeID)
		return err
	})
	if err != nil {
		return nil, err
	}
	if !s.files.HasSpace() {
		return nil, blob.ErrLowSpace
	}
	if !s.uploads.acquire(actor.user.ID, maxUploadsOfUser) {
		return nil, ErrTooManyUploads
	}
	return &AttachmentUpload{service: s, actor: actor, challengeID: challengeID}, nil
}

// Close removes the content unless an attachment took it.
func (u *AttachmentUpload) Close() {
	if u.content != nil {
		u.content.Discard()
	}
	u.service.uploads.release(u.actor.user.ID)
}

// Receive reads the content of one file outside every transaction.
func (u *AttachmentUpload) Receive(name string, content io.Reader) (err error) {
	if u.name, err = trimAttachmentName(name); err != nil {
		return err
	}
	u.content, err = u.service.files.Receive(content, u.service.maxAttachmentBytes)
	if errors.Is(err, blob.ErrTooLarge) {
		return ErrFileTooLarge
	}
	if err != nil {
		return fmt.Errorf("receive file, %w", err)
	}
	if u.image, err = readUploadedImage(u.content); err != nil {
		// The next start reads it. Until then the web app shows the name.
		u.isImageUnread = true
		log.Warn("attachment", "read picture of upload to challenge %s failed, %v", u.challengeID, err)
	}
	return nil
}

func readUploadedImage(content *blob.Upload) (*raster.Image, error) {
	file, err := content.Open()
	if err != nil {
		return nil, err
	}
	defer func() { _ = file.Close() }()
	return readImage(file, content.Size)
}

// Add makes the received file the next version of the attachment with the same source and name.
// It adds nothing when the current version has the same content. A client always adds to the files of the team.
func (u *AttachmentUpload) Add(
	ctx context.Context, source model.AttachmentSource,
) (attachment model.Attachment, added bool, err error) {
	if u.spendCode != nil && !u.spendCode() {
		return attachment, false, ErrUnusableTransferCode
	}
	if u.actor.apiToken != nil {
		source = model.SourceTeam
	}
	// Access can end while the upload runs.
	err = u.service.writeAs(ctx, u.actor, func(tx *store.Tx) error {
		challenge, err := authorizeChallenge(tx, u.actor, editChallenges, u.challengeID)
		if err != nil {
			return err
		}
		attachment, added, err = u.attach(tx, challenge, source)
		return err
	})
	if err != nil && u.content.Committed() {
		u.service.removeUnusedContent(ctx, []string{u.content.Hash.String()})
	}
	return attachment, added, err
}

// attach moves the content in place before its row exists, so that no crash leaves an attachment without content.
// The transaction keeps removeUnusedContent away until the row is committed.
func (u *AttachmentUpload) attach(
	tx *store.Tx, challenge model.Challenge, source model.AttachmentSource,
) (attachment model.Attachment, added bool, err error) {
	if source != model.SourceChallenge && source != model.SourceTeam {
		return attachment, false, ErrInvalidAttachmentSource
	}
	hash := u.content.Hash.String()
	id, err := tx.AttachmentID(challenge.ID, source, u.name)
	switch {
	case errors.Is(err, store.ErrNotFound):
	case err != nil:
		return attachment, false, err
	default:
		if attachment, err = tx.Attachment(id); err != nil {
			return attachment, false, err
		}
		isCurrent := !attachment.Removed && attachment.NotStoredReason == nil
		if isCurrent && attachment.Current().SHA256 == hash {
			return attachment, false, nil
		}
	}
	storage, err := u.service.teamStorage(tx, challenge.TeamID)
	if err != nil {
		return attachment, false, err
	}
	if err := storage.admit(tx, challenge.ID, hash, u.content.Size); err != nil {
		return attachment, false, err
	}
	if err := u.content.Commit(); err != nil {
		return attachment, false, fmt.Errorf("commit file, %w", err)
	}

	if id == "" {
		id, err = tx.CreateAttachment(model.Attachment{ChallengeID: challenge.ID, Source: source, Name: u.name})
		if err != nil {
			return attachment, false, err
		}
	}
	version, err := tx.AddAttachmentVersion(id, model.AttachmentVersion{
		SHA256: hash, Size: u.content.Size, Actor: u.actor.author(), At: tx.Now(),
	})
	if err != nil {
		return attachment, false, err
	}
	if !u.isImageUnread {
		if err := tx.SaveContentImage(hash, u.image); err != nil {
			return attachment, false, err
		}
	}
	if err := u.record(tx, challenge, source, id, version); err != nil {
		return attachment, false, err
	}
	if err := tx.RestartClaim(challenge.ID, u.actor.author()); err != nil {
		return attachment, false, err
	}
	attachment, err = tx.Attachment(id)
	return attachment, true, err
}

// teamStorage counts the bytes that one transaction adds, because the sum over the files of a team takes long.
type teamStorage struct {
	teamID         string
	used, maxBytes int64
	maxVersions    int
}

func (s *Service) teamStorage(tx *store.Tx, teamID string) (*teamStorage, error) {
	used, err := tx.AttachmentBytes(teamID)
	return &teamStorage{teamID: teamID, used: used, maxBytes: s.maxTeamAttachmentBytes, maxVersions: s.maxAttachmentVersions}, err
}

// admit counts content that the team has already as no new bytes, whatever other teams have.
// The caller adds the version in the same transaction.
func (t *teamStorage) admit(tx *store.Tx, challengeID, sha256 string, size int64) error {
	versions, err := tx.CountAttachmentVersions(challengeID)
	if err != nil {
		return err
	}
	if versions >= t.maxVersions {
		return ErrTooManyAttachmentVersions
	}
	return t.admitContent(tx, sha256, size)
}

// admitContent is admit without the limit of versions.
func (t *teamStorage) admitContent(tx *store.Tx, sha256 string, size int64) error {
	has, err := tx.TeamHasContent(t.teamID, sha256)
	if err != nil || has {
		return err
	}
	if t.used+size > t.maxBytes {
		return ErrQuotaExceeded
	}
	t.used += size
	return nil
}

// record gives a file from the organizers a revision of the challenge, because it is part of the challenge.
func (u *AttachmentUpload) record(
	tx *store.Tx, challenge model.Challenge, source model.AttachmentSource, id string, version int64,
) error {
	err := recordChallenge(tx, u.actor, challenge, model.EventAttachmentAdded, model.EventData{
		"attachment": id, "version": version, "name": u.name,
	})
	if err != nil || source == model.SourceTeam {
		return err
	}
	if u.FirstVersion {
		completes, err := completesFirstVersion(tx, u.actor, challenge)
		if err != nil {
			return err
		}
		if completes {
			return tx.PutFileInRevision(challenge.ID, id)
		}
	}
	return reviseFiles(tx, u.actor, challenge)
}

// completesFirstVersion reports whether the actor has created the challenge,
// and nothing has been written for its first version that a file added now would change.
func completesFirstVersion(tx *store.Tx, actor Actor, challenge model.Challenge) (bool, error) {
	if challenge.Version != 1 {
		return false, nil
	}
	first, err := tx.ChallengeRevision(challenge.ID, 1)
	if err != nil || first.Actor.User.ID != actor.user.ID {
		return false, err
	}
	findings, err := tx.FindingsWithoutBodies(challenge.ID)
	return len(findings) == 0, err
}

func reviseFiles(tx *store.Tx, actor Actor, challenge model.Challenge) error {
	challenge.Version++
	if err := tx.UpdateChallenge(challenge); err != nil {
		return err
	}
	if err := tx.AddRevision(challenge.ID, []string{"files"}, actor.author(), tx.Now()); err != nil {
		return err
	}
	return recordChallenge(tx, actor, challenge, model.EventChallengeUpdated, model.EventData{
		"version": challenge.Version, "changed": model.EventData{"files": model.EventData{}},
	})
}

func trimAttachmentName(name string) (string, error) {
	name, err := trimName(name, maxFileNameCharacters, ErrInvalidAttachmentName)
	if err != nil || !utf8.ValidString(name) || strings.ContainsAny(name, `/\`) || name == "." || name == ".." {
		return "", ErrInvalidAttachmentName
	}
	return name, nil
}

func (s *Service) Attachments(
	ctx context.Context, actor Actor, challengeID string,
) (attachments []model.Attachment, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeChallenge(tx, actor, viewTeam, challengeID); err != nil {
			return err
		}
		attachments, err = tx.Attachments(challengeID)
		return err
	})
	return attachments, err
}

func authorizeAttachment(tx *store.Tx, actor Actor, attachmentID string) (model.Attachment, error) {
	attachment, err := tx.Attachment(attachmentID)
	if errors.Is(err, store.ErrNotFound) {
		return model.Attachment{}, authorize(actor, viewTeam, noRole)
	}
	if err != nil {
		return model.Attachment{}, err
	}
	_, err = authorizeChallenge(tx, actor, viewTeam, attachment.ChallengeID)
	return attachment, err
}

// OpenAttachment reaches content only through an attachment of the team of the actor.
func (s *Service) OpenAttachment(
	ctx context.Context, actor Actor, attachmentID string, version int64,
) (content AttachmentContent, err error) {
	var hash blob.Hash
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		attachment, err := authorizeAttachment(tx, actor, attachmentID)
		if err != nil {
			return err
		}
		if version < 1 || version > int64(len(attachment.Versions)) {
			return ErrNotFound
		}
		stored := attachment.Versions[version-1]
		content = AttachmentContent{Name: attachment.Name, At: stored.At, Hash: stored.SHA256, Image: stored.Image}
		hash, _ = blob.ParseHash(stored.SHA256)
		return nil
	})
	if err != nil {
		return content, err
	}
	file, err := s.files.Open(hash)
	if errors.Is(err, fs.ErrNotExist) {
		// Its challenge was deleted after the read above, unless the directory lost a file.
		log.Warn("attachment", "attachment %s version %d has no content", attachmentID, version)
		return content, ErrNotFound
	}
	if err != nil {
		return content, fmt.Errorf("open content of attachment %s, %w", attachmentID, err)
	}
	content.Content = file
	return content, nil
}

// OpenAttachmentImage is OpenAttachment for a picture that a browser can show. Other content is not found.
func (s *Service) OpenAttachmentImage(
	ctx context.Context, actor Actor, attachmentID string, version int64,
) (AttachmentContent, error) {
	content, err := s.OpenAttachment(ctx, actor, attachmentID, version)
	if err != nil {
		return content, err
	}
	if content.Image == nil {
		return AttachmentContent{}, errors.Join(ErrNotFound, content.Content.Close())
	}
	return content, nil
}

// removeUnusedContent runs after the write that deleted the attachments, and nobody waits for it:
// the time would tell whether another team has the content.
func (s *Service) removeUnusedContent(ctx context.Context, hashes []string) {
	if len(hashes) == 0 {
		return
	}
	s.removals.Go(func() {
		if err := s.removeContent(context.WithoutCancel(ctx), hashes); err != nil {
			log.Warn("attachment", "remove unused content failed, %v", err)
		}
	})
}

func (s *Service) removeContent(ctx context.Context, hashes []string) error {
	var failures []error
	// The write lock keeps every upload from adding a row for content that is being removed.
	for some := range slices.Chunk(hashes, maxRemovalsPerWrite) {
		failures = append(failures, s.store.Write(ctx, func(tx *store.Tx) error {
			var failures []error
			for _, hash := range some {
				failures = append(failures, s.removeIfUnused(tx, hash))
			}
			// The files must be gone on disk before the list forgets them.
			return errors.Join(append(failures, s.files.Sync())...)
		}))
	}
	return errors.Join(failures...)
}

func (s *Service) removeIfUnused(tx *store.Tx, sha256 string) error {
	used, err := tx.HasContent(sha256)
	if err != nil {
		return err
	}
	if !used {
		if err := tx.DeleteContentImage(sha256); err != nil {
			return err
		}
		hash, _ := blob.ParseHash(sha256)
		err := s.files.Remove(hash)
		// It stays listed, so that a start removes it if the holder never does.
		if errors.Is(err, blob.ErrHeld) {
			return nil
		}
		if err != nil {
			return err
		}
	}
	return tx.UnlistContent(sha256)
}

// CleanAttachmentDir removes the temporary files that a crash left, and released content that still has its file.
// Only the server may call it, at its start, because it takes a running upload for one that did not end.
// Other content that the database does not name stays, because the database can be the wrong one.
// It also logs when the disk has too little space for files.
func (s *Service) CleanAttachmentDir(ctx context.Context) error {
	defer s.files.HasSpace()
	return errors.Join(s.files.RemoveTemporary(), s.removeListedContent(ctx), s.reportUnusedContent(ctx))
}

func (s *Service) removeListedContent(ctx context.Context) error {
	var hashes []string
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		hashes, err = tx.ListedContent()
		return err
	})
	if err != nil {
		return err
	}
	return s.removeContent(ctx, hashes)
}

func (s *Service) reportUnusedContent(ctx context.Context) error {
	var hashes []string
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		hashes, err = tx.Content()
		return err
	})
	if err != nil {
		return err
	}
	used := map[string]bool{}
	for _, hash := range hashes {
		used[hash] = true
	}
	files, bytes, err := s.files.Unused(func(hash blob.Hash) bool { return used[hash.String()] })
	if files > 0 {
		log.Warn("attachment", "unreferenced files stay: %d, %.1f MiB", files, float64(bytes)/(1<<20))
	}
	return err
}
