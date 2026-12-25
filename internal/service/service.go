package service

import (
	"context"
	"errors"
	"fmt"
	"net/netip"
	"sync"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/outbound"
	"github.com/R1c3P0T5/reecho/internal/serverkey"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var ErrStopping = errors.New("the server is stopping")

type Service struct {
	store     *store.Store
	hashSlots chan struct{}
	streams   concurrencyLimiter
	// key is nil without a key path, and when the key is lost.
	key  *serverkey.Key
	ctfd *ctfd.Client
	// syncing holds the IDs of the competitions that a sync is reading from CTFd.
	syncing sync.Map
	// running ends when the server stops, and with it every sync and credential check that a request waits for.
	running context.Context
	stop    context.CancelFunc
}

type Config struct {
	DatabasePath string
	// KeyPath is the file of the key that seals stored credentials. Without it, the service stores none.
	KeyPath string
	// CTFdNetworks hold CTFd instances at addresses that are not public.
	CTFdNetworks []netip.Prefix
}

func Open(ctx context.Context, config Config) (*Service, error) {
	db, err := store.Open(ctx, config.DatabasePath)
	if err != nil {
		return nil, err
	}
	// A server without account events clears them here.
	if err := db.Write(ctx, clearOldAddresses); err != nil {
		return nil, errors.Join(fmt.Errorf("clear old client addresses, %w", err), db.Close())
	}
	s := &Service{store: db, hashSlots: make(chan struct{}, maxConcurrentHashes)}
	s.running, s.stop = context.WithCancel(context.Background())
	s.ctfd = &ctfd.Client{HTTP: outbound.NewClient(outbound.Options{
		AllowedNetworks:  config.CTFdNetworks,
		Timeout:          ctfdRequestTimeout,
		MaxResponseBytes: maxCTFdResponseBytes,
	})}
	if config.KeyPath == "" {
		return s, nil
	}
	if s.key, err = openServerKey(ctx, db, config.KeyPath); err != nil {
		return nil, errors.Join(err, db.Close())
	}
	return s, nil
}

// write ends expired claims first, so that their events come before those of fn.
func (s *Service) write(ctx context.Context, fn func(*store.Tx) error) error {
	return s.store.Write(ctx, func(tx *store.Tx) error {
		if err := endExpiredClaims(tx); err != nil {
			return err
		}
		return fn(tx)
	})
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
	return s.store.Close()
}

func (s *Service) Health(ctx context.Context) error {
	return s.store.Ping(ctx)
}
