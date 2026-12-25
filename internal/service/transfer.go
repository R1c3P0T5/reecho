package service

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	transferCodeLifetime = 5 * time.Minute
	// The limits count downloads and uploads apart.
	maxTransferCodesOfClient = 20
	maxTransferCodesOfMember = 200
	maxTransferCodes         = 10_000
)

var (
	ErrUnusableTransferCode = errors.New("the transfer code is unknown, used or expired: ask for another one")
	ErrTooManyTransferCodes = errors.New("too many transfer codes are unused: use them or wait 5 minutes")

	errTooManyCodesOfClient = fmt.Errorf("%w, a token can have %d", ErrTooManyTransferCodes, maxTransferCodesOfClient)
	errTooManyCodesOfMember = fmt.Errorf("%w, a member can have %d", ErrTooManyTransferCodes, maxTransferCodesOfMember)
	errTooManyCodes         = fmt.Errorf("%w, the server holds %d", ErrTooManyTransferCodes, maxTransferCodes)
)

// TransferCode lets its holder transfer one file as the client that asked for it.
type TransferCode struct {
	Code      string
	ExpiresAt time.Time
}

type downloadTarget struct {
	attachmentID string
	version      int64
}

type uploadTarget struct{ challengeID, name string }

// transferCodes are lost when the server stops. The client then asks for another one.
type transferCodes[Target any] struct {
	mutex  sync.Mutex
	byHash map[string]*transfer[Target]
}

type transfer[Target any] struct {
	clientID  string
	memberID  string
	tokenHash []byte
	expiresAt time.Time
	target    Target
	spent     bool
}

func (c *transferCodes[Target]) issue(actor Actor, target Target, now time.Time) (TransferCode, error) {
	c.mutex.Lock()
	defer c.mutex.Unlock()
	ofClient, ofMember := 0, 0
	for hash, t := range c.byHash {
		if t.spent || !now.Before(t.expiresAt) {
			delete(c.byHash, hash)
			continue
		}
		if t.clientID == actor.apiToken.ID {
			ofClient++
		}
		if t.memberID == actor.user.ID {
			ofMember++
		}
	}
	switch {
	case ofClient >= maxTransferCodesOfClient:
		return TransferCode{}, errTooManyCodesOfClient
	case ofMember >= maxTransferCodesOfMember:
		return TransferCode{}, errTooManyCodesOfMember
	case len(c.byHash) >= maxTransferCodes:
		return TransferCode{}, errTooManyCodes
	}
	if c.byHash == nil {
		c.byHash = map[string]*transfer[Target]{}
	}
	code := TransferCode{Code: newToken(), ExpiresAt: now.Add(transferCodeLifetime).UTC().Truncate(time.Second)}
	c.byHash[string(hashToken(code.Code))] = &transfer[Target]{
		clientID: actor.apiToken.ID, memberID: actor.user.ID, tokenHash: actor.tokenHash, expiresAt: code.ExpiresAt, target: target,
	}
	return code, nil
}

func (c *transferCodes[Target]) find(code string, now time.Time) (*transfer[Target], error) {
	c.mutex.Lock()
	defer c.mutex.Unlock()
	t := c.byHash[string(hashToken(code))]
	if t == nil || t.spent || !now.Before(t.expiresAt) {
		return nil, ErrUnusableTransferCode
	}
	return t, nil
}

// spend is false when another transfer with the code was first. A code can expire during its transfer.
func (c *transferCodes[Target]) spend(t *transfer[Target]) bool {
	c.mutex.Lock()
	defer c.mutex.Unlock()
	if t.spent {
		return false
	}
	t.spent = true
	return true
}

// IssueDownloadCode is for the current version when version is nil. The attachment holds the version that it returns.
func (s *Service) IssueDownloadCode(
	ctx context.Context, actor Actor, attachmentID string, version *int64,
) (code TransferCode, attachment model.Attachment, chosen model.AttachmentVersion, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if attachment, err = authorizeAttachment(tx, actor, attachmentID); err != nil {
			return err
		}
		if actor.apiToken == nil {
			return ErrForbidden
		}
		number := int64(len(attachment.Versions))
		if version != nil {
			number = *version
		}
		if number < 1 || number > int64(len(attachment.Versions)) {
			return ErrNotFound
		}
		chosen = attachment.Versions[number-1]
		return nil
	})
	if err != nil {
		return code, attachment, chosen, err
	}
	code, err = s.downloadCodes.issue(actor, downloadTarget{attachmentID, chosen.Version}, time.Now())
	return code, attachment, chosen, err
}

// IssueUploadCode binds the name to the code, so that no command has to hold it.
func (s *Service) IssueUploadCode(ctx context.Context, actor Actor, challengeID, name string) (TransferCode, error) {
	err := s.store.Read(ctx, func(tx *store.Tx) error {
		_, err := authorizeChallenge(tx, actor, editChallenges, challengeID)
		return err
	})
	if err != nil {
		return TransferCode{}, err
	}
	if actor.apiToken == nil {
		return TransferCode{}, ErrForbidden
	}
	if name, err = trimAttachmentName(name); err != nil {
		return TransferCode{}, err
	}
	return s.uploadCodes.issue(actor, uploadTarget{challengeID, name}, time.Now())
}

// OpenAttachmentWithCode leaves the code usable until the caller calls finish, so that a broken download can be repeated.
func (s *Service) OpenAttachmentWithCode(
	ctx context.Context, code, address string,
) (content AttachmentContent, finish func(), err error) {
	t, err := s.downloadCodes.find(code, time.Now())
	if err != nil {
		return content, nil, err
	}
	actor, err := s.transferActor(ctx, t.tokenHash, address)
	if err != nil {
		return content, nil, err
	}
	content, err = s.OpenAttachment(ctx, actor, t.target.attachmentID, t.target.version)
	return content, func() { s.downloadCodes.spend(t) }, err
}

// StartUploadWithCode returns an upload whose Add spends the code, so that a broken upload can be repeated.
func (s *Service) StartUploadWithCode(ctx context.Context, code, address string) (*AttachmentUpload, error) {
	t, err := s.uploadCodes.find(code, time.Now())
	if err != nil {
		return nil, err
	}
	actor, err := s.transferActor(ctx, t.tokenHash, address)
	if err != nil {
		return nil, err
	}
	upload, err := s.StartUpload(ctx, actor, t.target.challengeID)
	if err != nil {
		return nil, err
	}
	upload.name = t.target.name
	upload.spendCode = func() bool { return s.uploadCodes.spend(t) }
	return upload, nil
}

// transferActor reads the token again, because it can end after the code was issued.
func (s *Service) transferActor(ctx context.Context, tokenHash []byte, address string) (Actor, error) {
	actor, err := s.authenticateAPIToken(ctx, tokenHash, address)
	if err == nil && !actor.LoggedIn() {
		return Actor{}, ErrUnusableTransferCode
	}
	return actor, err
}
