// Package blob keeps files under the SHA-256 of their content.
package blob

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"

	"github.com/R1c3P0T5/reecho/internal/log"
)

const (
	uploadPrefix  = "upload-"
	removedPrefix = "removed-"
)

var ErrTooLarge = errors.New("the content is larger than the limit")

type Hash [sha256.Size]byte

func (h Hash) String() string { return hex.EncodeToString(h[:]) }

// Store is one directory. A file named by a hash is content, and one with a prefix is temporary.
type Store struct {
	dir string

	// Deleting a large file takes long, so it happens in the background, one file at a time.
	removals sync.WaitGroup
	removing sync.Mutex
	closed   atomic.Bool
}

func Open(dir string) (*Store, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, err
	}
	return &Store{dir: dir}, nil
}

// Close waits for the file that is being deleted. RemoveTemporary deletes the others after the next start.
func (s *Store) Close() {
	s.closed.Store(true)
	s.removals.Wait()
}

// Upload is content in a temporary file, which Commit or Discard ends.
type Upload struct {
	Hash      Hash
	Size      int64
	store     *Store
	path      string
	committed bool
}

// Receive never holds the content in memory. It returns ErrTooLarge for content of more than maxBytes.
func (s *Store) Receive(content io.Reader, maxBytes int64) (upload *Upload, err error) {
	file, err := os.CreateTemp(s.dir, uploadPrefix+"*")
	if err != nil {
		return nil, err
	}
	defer func() {
		if err = errors.Join(err, file.Close()); err != nil {
			_ = os.Remove(file.Name())
		}
	}()

	hash := sha256.New()
	size, err := io.Copy(io.MultiWriter(file, hash), io.LimitReader(content, maxBytes+1))
	if err != nil {
		return nil, err
	}
	if size > maxBytes {
		return nil, ErrTooLarge
	}
	// The content must be on disk before a name leads to it.
	if err := file.Sync(); err != nil {
		return nil, err
	}
	upload = &Upload{Size: size, path: file.Name(), store: s}
	hash.Sum(upload.Hash[:0])
	return upload, nil
}

// Commit takes the same steps for new content and for content that is there already, so that its time tells neither.
func (u *Upload) Commit() error {
	content := u.store.path(u.Hash)
	u.committed = true
	if there, err := os.Stat(content); err == nil && there.Mode().IsRegular() && there.Size() == u.Size {
		if err := u.store.remove(u.path); err != nil {
			return err
		}
	} else if err := os.Rename(u.path, content); err != nil {
		return err
	}
	u.path = ""
	return syncDir(u.store.dir)
}

// Committed is true once Commit was called, even if it failed halfway.
func (u *Upload) Committed() bool { return u.committed }

// Discard does nothing after a successful Commit.
func (u *Upload) Discard() {
	if u.path != "" {
		_ = os.Remove(u.path)
		u.path = ""
	}
}

func (s *Store) path(hash Hash) string { return filepath.Join(s.dir, hash.String()) }

func (s *Store) Open(hash Hash) (*os.File, error) {
	return os.Open(s.path(hash)) //nolint:gosec // the name is the hex of a hash
}

// Remove takes the content away at once and deletes its file in the background.
func (s *Store) Remove(hash Hash) error {
	err := s.remove(s.path(hash))
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	return err
}

func (s *Store) remove(path string) error {
	removed := filepath.Join(s.dir, removedPrefix+rand.Text())
	if err := os.Rename(path, removed); err != nil {
		return err
	}
	s.removals.Go(func() {
		s.removing.Lock()
		defer s.removing.Unlock()
		if s.closed.Load() {
			return
		}
		if err := os.Remove(removed); err != nil {
			log.Warn("blob", "delete removed file failed, the next start tries again, %v", err)
		}
	})
	return nil
}

// RemoveTemporary removes what a crash left of uploads and removals. No upload may run meanwhile.
func (s *Store) RemoveTemporary() error {
	entries, err := os.ReadDir(s.dir)
	if err != nil {
		return err
	}
	var failures []error
	for _, entry := range entries {
		if strings.HasPrefix(entry.Name(), uploadPrefix) || strings.HasPrefix(entry.Name(), removedPrefix) {
			failures = append(failures, os.Remove(filepath.Join(s.dir, entry.Name())))
		}
	}
	return errors.Join(failures...)
}

// Unused counts the content that used does not name.
func (s *Store) Unused(used func(Hash) bool) (files int, bytes int64, err error) {
	entries, err := os.ReadDir(s.dir)
	if err != nil {
		return 0, 0, err
	}
	for _, entry := range entries {
		if hash, isContent := ParseHash(entry.Name()); !isContent || used(hash) {
			continue
		}
		file, err := entry.Info()
		if err != nil {
			return files, bytes, err
		}
		files++
		bytes += file.Size()
	}
	return files, bytes, nil
}

// ParseHash accepts only the text that String returns.
func ParseHash(text string) (hash Hash, ok bool) {
	if len(text) != hex.EncodedLen(len(hash)) {
		return hash, false
	}
	_, err := hex.Decode(hash[:], []byte(text))
	return hash, err == nil && hash.String() == text
}
