package service

import (
	"context"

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
	return &Service{store: db, hashSlots: make(chan struct{}, maxConcurrentHashes)}, nil
}

func (s *Service) Close() error {
	return s.store.Close()
}

func (s *Service) Health(ctx context.Context) error {
	return s.store.Ping(ctx)
}
