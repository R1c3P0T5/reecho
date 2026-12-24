package service

import (
	"context"
	"errors"
	"fmt"

	"github.com/R1c3P0T5/reecho/internal/store"
)

type Service struct {
	store     *store.Store
	hashSlots chan struct{}
	streams   streamLimiter
}

type Config struct {
	DatabasePath string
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
	return &Service{store: db, hashSlots: make(chan struct{}, maxConcurrentHashes)}, nil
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

func (s *Service) Close() error {
	return s.store.Close()
}

func (s *Service) Health(ctx context.Context) error {
	return s.store.Ping(ctx)
}
