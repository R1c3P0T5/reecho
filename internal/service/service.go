package service

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/netip"
	"sync"
	"sync/atomic"
	"time"

	"github.com/alexedwards/argon2id"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/ctftime"
	"github.com/R1c3P0T5/reecho/internal/outbound"
	"github.com/R1c3P0T5/reecho/internal/serverkey"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrStopping = errors.New("the server is stopping")

type Service struct {
	store         *store.Store
	files         *blob.Store
	hashSlots     chan struct{}
	hashParams    *argon2id.Params
	streams       concurrencyLimiter
	uploads       concurrencyLimiter
	archives      concurrencyLimiter
	downloadCodes transferCodes[downloadTarget]
	uploadCodes   transferCodes[uploadTarget]
	// key is nil without a key path, and when the key is lost.
	key     *serverkey.Key
	ctfd    *ctfd.Client
	ctftime *ctftime.Events
	// syncing holds the IDs of the competitions that a sync is reading from CTFd.
	syncing sync.Map
	// requestedSyncs has a place for each requested sync that may run.
	requestedSyncs chan struct{}
	syncsOfTeams   concurrencyLimiter
	// running ends when the server stops, and with it every sync and credential check that a request waits for.
	running context.Context
	stop    context.CancelFunc
	seen    eventPositions
	// Close waits for the removals, because no later start repeats them.
	removals sync.WaitGroup
	// Close waits for ReadStoredImages.
	imageReads sync.WaitGroup
	// Tests lower the limits.
	maxAttachmentBytes, maxTeamAttachmentBytes int64
	maxAttachmentVersions                      int
	maxSyncWriteTime                           time.Duration
	sessionUses                                useRecorder
	databasePath                               string
	startedAt                                  time.Time
	facts                                      ServerFacts
	// lastSyncCheck is when the sync scheduler last looked for due connections.
	lastSyncCheck atomic.Pointer[time.Time]
}

type Config struct {
	DatabasePath string
	// AttachmentDir holds the content of the attachments.
	AttachmentDir string
	// KeyPath is the file of the key that seals stored credentials. Without it, the service stores none.
	KeyPath string
	// CTFtimeClient replaces the client of CTFtime in tests.
	CTFtimeClient *http.Client
	// CTFdNetworks hold CTFd instances at addresses that would be refused.
	CTFdNetworks []netip.Prefix
	// PasswordHash is the cost of new password hashes, by default the one of RFC 9106.
	PasswordHash *argon2id.Params
	Server       ServerFacts
}

func Open(ctx context.Context, config Config) (*Service, error) {
	files, err := blob.Open(config.AttachmentDir)
	if err != nil {
		return nil, fmt.Errorf("open attachment directory %s, %w", config.AttachmentDir, err)
	}
	db, err := store.Open(ctx, config.DatabasePath)
	if err != nil {
		return nil, err
	}
	// A server without account events or logins clears them here.
	if err := db.Write(ctx, clearOutdated); err != nil {
		return nil, errors.Join(fmt.Errorf("clear expired sessions and old client addresses, %w", err), db.Close())
	}
	s := &Service{
		store: db, files: files, hashSlots: make(chan struct{}, maxConcurrentHashes),
		hashParams:         cmp.Or(config.PasswordHash, defaultHashParams),
		maxAttachmentBytes: MaxAttachmentBytes, maxTeamAttachmentBytes: maxTeamAttachmentBytes,
		maxAttachmentVersions: maxAttachmentVersionsOfChallenge,
		maxSyncWriteTime:      maxSyncWriteTime,
		requestedSyncs:        make(chan struct{}, maxRequestedSyncs),
		databasePath:          config.DatabasePath,
		startedAt:             db.Now(),
		facts:                 config.Server,
	}
	s.running, s.stop = context.WithCancel(context.Background())
	s.ctfd = &ctfd.Client{
		HTTP: outbound.NewClient(outbound.Options{
			AllowedNetworks:  config.CTFdNetworks,
			PermitPrivate:    true,
			Timeout:          ctfdRequestTimeout,
			MaxResponseBytes: maxCTFdResponseBytes,
		}),
		Files: outbound.NewClient(outbound.Options{
			AllowedNetworks:  config.CTFdNetworks,
			Timeout:          scheduledDownloads.total,
			MaxResponseBytes: MaxAttachmentBytes,
		}),
		FileIdleTimeout: ctfdDownloadIdleTimeout,
	}
	s.ctftime = &ctftime.Events{HTTP: cmp.Or(config.CTFtimeClient, outbound.NewClient(outbound.Options{
		Timeout: ctftime.RequestTimeout, MaxResponseBytes: ctftime.MaxResponseBytes,
	})), CheckLogo: checkLogo}
	if config.KeyPath == "" {
		return s, nil
	}
	if s.key, err = openServerKey(ctx, db, config.KeyPath); err != nil {
		return nil, errors.Join(err, db.Close())
	}
	return s, nil
}

// write ends expired claims first, so that their events come before those of fn.
// After the commit it removes what only deleted attachments and revoked tokens had.
func (s *Service) write(ctx context.Context, fn func(*store.Tx) error) error {
	var released, revoked []string
	err := s.store.Write(ctx, func(tx *store.Tx) error {
		if err := endExpiredClaims(tx); err != nil {
			return err
		}
		if err := fn(tx); err != nil {
			return err
		}
		released, revoked = tx.ReleasedContent(), tx.RevokedAPITokens()
		return addNotifications(tx)
	})
	if err == nil {
		s.seen.forget(revoked)
		s.removeUnusedContent(ctx, released)
	}
	return err
}

// whileRunning calls fn with a context that also ends when the server stops, and reports that end as ErrStopping.
func (s *Service) whileRunning(ctx context.Context, fn func(context.Context) error) error {
	if s.running.Err() != nil {
		return ErrStopping
	}
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	defer context.AfterFunc(s.running, cancel)()
	err := fn(ctx)
	if errors.Is(err, context.Canceled) && s.running.Err() != nil {
		return ErrStopping
	}
	return err
}

// Stop ends the syncs and credential checks that requests wait for. The server calls it before it waits for its requests.
func (s *Service) Stop() {
	s.stop()
}

func (s *Service) Close() error {
	s.stop()
	s.sessionUses.writes.Wait()
	s.removals.Wait()
	s.imageReads.Wait()
	s.files.Close()
	return s.store.Close()
}

func (s *Service) Health(ctx context.Context) error {
	return s.store.Ping(ctx)
}
