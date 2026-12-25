package blob

import (
	"bytes"
	"errors"
	"io"
	"testing"
)

func TestUploadsTogetherKeepReserve(t *testing.T) {
	const total, reserved, mebibyte = 100 << 30, 1 << 30, 1 << 20
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	const aboveReserve = 6 * mebibyte
	free, used := int64(reserved+aboveReserve), int64(0)
	s.DiskSpace = func(string) (uint64, uint64, error) {
		return uint64(free - used), total, nil //nolint:gosec // the test never uses a GiB
	}

	uploads := make([]reservingWriter, 8)
	for i := range uploads {
		uploads[i] = reservingWriter{io.Discard, s}
	}
	chunk := make([]byte, mebibyte)
	// In turn, so that no upload writes much by itself.
	for i := 0; err == nil && used < 64*mebibyte; i++ {
		if _, err = uploads[i%len(uploads)].Write(chunk); err == nil {
			used += mebibyte
		}
	}
	if !errors.Is(err, ErrLowSpace) {
		t.Errorf("uploads into the reserve got %v", err)
	}
	if taken := used - aboveReserve; taken > uncheckedBytes {
		t.Errorf("the uploads took %d MiB of the reserve", taken/mebibyte)
	}

	// The space that refused files give back must not let the next ones in.
	used = 0
	if _, err := s.Receive(bytes.NewReader(chunk), mebibyte); !errors.Is(err, ErrLowSpace) {
		t.Errorf("an upload after refused ones got %v", err)
	}
	if s.HasSpace() {
		t.Error("files are stored again as soon as refused ones are deleted")
	}
	free = reserved * 5 / 4
	if !s.HasSpace() {
		t.Error("files are refused with enough space")
	}
}
