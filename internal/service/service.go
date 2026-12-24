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
}

func Open(ctx context.Context, databasePath string) (*Service, error) {
	db, err := store.Open(ctx, databasePath)
	if err != nil {
		return nil, err
	}
	// A server without account events clears them here.
	if err := db.Write(ctx, clearOldAddresses); err != nil {
		return nil, errors.Join(fmt.Errorf("clear old client addresses, %w", err), db.Close())
	}
	return &Service{store: db, hashSlots: make(chan struct{}, maxConcurrentHashes)}, nil
}

func (s *Service) Close() error {
	return s.store.Close()
}

func (s *Service) Health(ctx context.Context) error {
	return s.store.Ping(ctx)
}
