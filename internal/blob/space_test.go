package blob

import (
	"errors"
	"io"
	"os"
	"sync"
	"sync/atomic"
	"testing"
)

type zeros struct{}

func (zeros) Read(content []byte) (int, error) {
	clear(content)
	return len(content), nil
}

func TestParallelUploadsKeepReserve(t *testing.T) {
	const total, reserved, mebibyte = 100 << 30, 1 << 30, 1 << 20
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	var free atomic.Int64
	free.Store(reserved + 6*mebibyte)
	usedBytes := func() (used int64) {
		entries, err := os.ReadDir(s.dir)
		if err != nil {
			t.Error(err)
		}
		for _, entry := range entries {
			if file, err := entry.Info(); err == nil {
				used += file.Size()
			}
		}
		return used
	}
	lowest := int64(total)
	s.DiskSpace = func(string) (uint64, uint64, error) {
		available := free.Load() - usedBytes()
		lowest = min(lowest, available)
		return uint64(available), total, nil //nolint:gosec // the test never uses a GiB
	}

	var uploads sync.WaitGroup
	for range 8 {
		uploads.Go(func() {
			if _, err := s.Receive(io.LimitReader(zeros{}, 8*mebibyte), 8*mebibyte); !errors.Is(err, ErrLowSpace) {
				t.Errorf("an upload into the reserve got %v", err)
			}
		})
	}
	uploads.Wait()
	if lowest < reserved-5*mebibyte {
		t.Errorf("the uploads took %d MiB of the reserve", (reserved-lowest)/mebibyte)
	}
	if used := usedBytes(); used != 0 {
		t.Errorf("the refused uploads left %d bytes", used)
	}
	// The refused files are gone, and what they took must not let the next ones in.
	if s.HasSpace() {
		t.Error("files are stored again as soon as refused ones are deleted")
	}
	free.Store(reserved * 5 / 4)
	if !s.HasSpace() {
		t.Error("files are refused with enough space")
	}
}
