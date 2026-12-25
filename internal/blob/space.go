package blob

import (
	"errors"
	"io"
	"sync"
	"sync/atomic"

	"github.com/R1c3P0T5/reecho/internal/log"
)

const (
	// The reserve is the smaller of both, so that a small disk still takes files.
	maxReservedBytes  = 1 << 30
	reservedPartOfAll = 20
	// Asking the system costs a call, so all uploads together write this much between two checks.
	uncheckedBytes = 4 << 20
)

// ErrLowSpace refuses content that would take the space that the database needs.
var ErrLowSpace = errors.New("the server is low on disk space and takes no files, but still saves text: " +
	"ask its administrator to free disk space")

// reserve keeps a part of the disk free of content.
type reserve struct {
	written atomic.Int64
	isLow   atomic.Bool
	// isFull is a full disk or quota that the free space did not show.
	isFull atomic.Bool

	checking  sync.Mutex
	isUnknown bool
}

// HasSpace asks the system for the free space. A disk that does not tell it takes files.
func (s *Store) HasSpace() bool {
	r := &s.reserve
	r.checking.Lock()
	defer r.checking.Unlock()
	r.written.Store(0)
	available, total, err := s.DiskSpace(s.dir)
	if err != nil || total == 0 {
		if !r.isUnknown {
			log.Warn("blob", "free disk space unknown, files are stored without a reserve, %v", err)
		}
		r.isUnknown = true
		r.isLow.Store(false)
		return true
	}
	r.isUnknown = false

	reserved := min(maxReservedBytes, total/reservedPartOfAll)
	wasLow, needed := r.isLow.Load(), reserved
	if wasLow {
		// The space of a refused file must not end the state that refused it.
		needed += reserved / 4
	}
	isLow := available < needed
	r.isLow.Store(isLow)
	switch {
	case isLow && !wasLow:
		log.Warn("blob", "disk space low, files are refused: %d MiB free, %d MiB reserved", available>>20, reserved>>20)
	case !isLow && wasLow:
		log.OK("blob", "disk space sufficient, files are stored again: %d MiB free", available>>20)
	}
	return !isLow
}

func (r *reserve) explainFullDisk(err error) error {
	switch {
	case isDiskFull(err):
		if !r.isFull.Swap(true) {
			log.Warn("blob", "disk or quota full, files are refused, %v", err)
		}
		return ErrLowSpace
	case err == nil && r.isFull.Swap(false):
		log.OK("blob", "disk or quota no longer full, files are stored again")
	}
	return err
}

type reservingWriter struct {
	file  io.Writer
	store *Store
}

// Write stops every upload once one of them finds too little space.
func (w *reservingWriter) Write(content []byte) (int, error) {
	r := &w.store.reserve
	if r.isLow.Load() || r.written.Add(int64(len(content))) >= uncheckedBytes && !w.store.HasSpace() {
		return 0, ErrLowSpace
	}
	return w.file.Write(content)
}
