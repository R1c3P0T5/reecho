package service

import (
	"cmp"
	"context"
	"math"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// SystemLog returns the events before the ID, newest first, or the newest when before is 0.
func (s *Service) SystemLog(
	ctx context.Context, actor Actor, before int64, limit int,
) (events []model.SystemEvent, more bool, err error) {
	if err := authorize(actor, viewSystemLog, noRole); err != nil {
		return nil, false, err
	}
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		found, err := tx.SystemEventsBefore(cmp.Or(before, math.MaxInt64), limit+1)
		events, more = cutPage(found, limit)
		return err
	})
	return events, more, err
}
