package service

import (
	"context"

	"github.com/R1c3P0T5/reecho/internal/store"
)

type Service struct {
	store *store.Store
}

func New(s *store.Store) *Service {
	return &Service{store: s}
}

func (s *Service) Health(ctx context.Context) error {
	return s.store.Ping(ctx)
}
