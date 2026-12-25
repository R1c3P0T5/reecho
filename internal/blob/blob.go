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

var (
	ErrTooLarge = errors.New("the content is larger than the limit")
	ErrDamaged  = errors.New("the content does not have its hash")
	ErrHeld     = errors.New("an upload holds the content")
)

type Hash [sha256.Size]byte

func (h Hash) String() string { return hex.EncodeToString(h[:]) }

// Store is one directory. A file named by a hash is content, and one with a prefix is temporary.
type Store struct {
	dir string
	// DiskSpace returns the bytes that can still be written to the disk of a directory, and its size. Tests replace it.
	DiskSpace func(dir string) (available, total uint64, err error)
	reserve   reserve

	// Deleting a large file takes long, so it happens in the background, one file at a time.
	removals sync.WaitGroup
	removing sync.Mutex
	closed   atomic.Bool

	holding sync.Mutex
	// held counts the uploads that keep Remove away from content.
	held map[Hash]int
}

func Open(dir string) (*Store, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, err
	}
	return &Store{dir: dir, DiskSpace: diskSpace, held: map[Hash]int{}}, nil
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
	holds     bool
}

// Receive never holds the content in memory. It returns ErrTooLarge for content of more than maxBytes,
// and ErrLowSpace when the disk has too little space or the space runs out meanwhile.
func (s *Store) Receive(content io.Reader, maxBytes int64) (upload *Upload, err error) {
	if !s.HasSpace() {
		return nil, ErrLowSpace
	}
	upload, err = s.receive(content, maxBytes)
	return upload, s.reserve.explainFullDisk(err)
}

func (s *Store) receive(content io.Reader, maxBytes int64) (upload *Upload, err error) {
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
	size, err := io.Copy(io.MultiWriter(&reservingWriter{file, s}, hash), io.LimitReader(content, maxBytes+1))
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

// Open reads the content before Commit or Discard.
func (u *Upload) Open() (*os.File, error) { return os.Open(u.path) }

// Commit takes the same steps for new content and for content that is there already, so that its time tells neither.
func (u *Upload) Commit() error {
	if err := u.moveIntoPlace(); err != nil {
		return err
	}
	return SyncDir(u.store.dir)
}

// CommitAll commits uploads before a row names their content, and syncs the directory once.
// Remove leaves the content alone until Discard.
func (s *Store) CommitAll(uploads []*Upload) error {
	if len(uploads) == 0 {
		return nil
	}
	for _, u := range uploads {
		s.holding.Lock()
		s.held[u.Hash]++
		s.holding.Unlock()
		u.holds = true
		if err := u.moveIntoPlace(); err != nil {
			return err
		}
	}
	return SyncDir(s.dir)
}

func (u *Upload) moveIntoPlace() error {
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
	return nil
}

// Committed is true once a commit was tried, even if it failed halfway.
func (u *Upload) Committed() bool { return u.committed }

// Discard ends the upload. Content that was committed stays.
func (u *Upload) Discard() {
	if u.holds {
		u.holds = false
		u.store.release(u.Hash)
	}
	if u.path != "" {
		_ = os.Remove(u.path)
		u.path = ""
	}
}

func (s *Store) release(hash Hash) {
	s.holding.Lock()
	defer s.holding.Unlock()
	if s.held[hash]--; s.held[hash] == 0 {
		delete(s.held, hash)
	}
}

func (s *Store) path(hash Hash) string { return filepath.Join(s.dir, hash.String()) }

func (s *Store) Open(hash Hash) (*os.File, error) {
	return os.Open(s.path(hash)) //nolint:gosec // the name is the hex of a hash
}

// SourceError is a failure of the content that is read, not of the place that it goes to.
type SourceError struct{ err error }

func (e *SourceError) Error() string { return e.err.Error() }

func (e *SourceError) Unwrap() error { return e.err }

type sourceReader struct{ io.Reader }

func (r sourceReader) Read(p []byte) (int, error) {
	n, err := r.Reader.Read(p)
	// io.Copy compares with io.EOF itself.
	if err != nil && err != io.EOF {
		err = &SourceError{err}
	}
	return n, err
}

// Copy copies content from one directory to another, where no content of that hash may be.
// A SourceError with fs.ErrNotExist means missing content, and one with ErrDamaged changed content.
func Copy(from, to string, hash Hash) (size int64, err error) {
	target, err := os.OpenFile((&Store{dir: to}).path(hash), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return 0, err
	}
	defer func() {
		if err = errors.Join(err, target.Close()); err != nil {
			_ = os.Remove(target.Name())
		}
	}()
	if size, err = Check(from, hash, target); err != nil {
		return size, err
	}
	return size, target.Sync()
}

// Check reads content into out and fails like Copy.
func Check(dir string, hash Hash, out io.Writer) (size int64, err error) {
	file, err := (&Store{dir: dir}).Open(hash)
	if err != nil {
		return 0, &SourceError{err}
	}
	defer func() { err = errors.Join(err, file.Close()) }()

	sum := sha256.New()
	if size, err = io.Copy(io.MultiWriter(out, sum), sourceReader{file}); err != nil {
		return size, err
	}
	if Hash(sum.Sum(nil)) != hash {
		return size, &SourceError{ErrDamaged}
	}
	return size, nil
}

// Remove takes the content away at once and deletes its file in the background.
// It returns ErrHeld while an upload of CommitAll holds the content, whose owner then removes what no row names.
func (s *Store) Remove(hash Hash) error {
	s.holding.Lock()
	defer s.holding.Unlock()
	if s.held[hash] > 0 {
		return ErrHeld
	}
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

// Sync makes the removals so far last through a crash.
func (s *Store) Sync() error { return SyncDir(s.dir) }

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
