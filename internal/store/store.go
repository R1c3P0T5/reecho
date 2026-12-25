package store

import (
	"cmp"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"os"
	"sync/atomic"
	"time"

	"modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
)

const maxReaders = 8

var (
	ErrNotFound = errors.New("not found")
	ErrDiskFull = errors.New("the disk of the server is full and nothing is saved: ask its administrator to free disk space")
)

// Store writes through one connection, so write transactions run one at a time.
type Store struct {
	read     *sql.DB
	write    *sql.DB
	watchers watchers
	isFull   atomic.Bool
	// Now is the clock, which tests replace.
	Now func() time.Time
}

type Tx struct {
	ctx context.Context
	tx  *sql.Tx
	now time.Time
	// The teams of the added events are signaled after the commit.
	addedEvents      []model.Event
	releasedContent  []string
	revokedAPITokens []string
}

func Open(ctx context.Context, path string) (*Store, error) {
	if err := createPrivate(path); err != nil {
		return nil, err
	}
	if err := migrate(ctx, path, migrations); err != nil {
		return nil, fmt.Errorf("open database %s, %w", path, err)
	}
	write, err := connect(path, 1, url.Values{
		"_txlock":       {"immediate"},
		"_foreign_keys": {"on"},
	})
	if err != nil {
		return nil, err
	}
	read, err := connect(path, maxReaders, url.Values{"mode": {"ro"}})
	if err != nil {
		return nil, errors.Join(err, write.Close())
	}
	return &Store{read: read, write: write, watchers: newWatchers(), Now: time.Now}, nil
}

func connect(path string, connections int, options url.Values) (*sql.DB, error) {
	options.Set("_busy_timeout", "5000")
	db, err := sql.Open("sqlite", "file:"+(&url.URL{Path: path}).EscapedPath()+"?"+options.Encode())
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(connections)
	db.SetMaxIdleConns(connections)
	return db, nil
}

// SQLite gives the -wal and -shm files the mode of the database file.
func createPrivate(path string) error {
	file, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, 0o600) //nolint:gosec // the operator chooses the path
	if err != nil {
		return err
	}
	if err := file.Close(); err != nil {
		return err
	}
	for _, name := range []string{path, path + "-wal", path + "-shm"} {
		if err := os.Chmod(name, 0o600); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return err
		}
	}
	return nil
}

func (s *Store) Close() error {
	return errors.Join(s.read.Close(), s.write.Close())
}

func (s *Store) Ping(ctx context.Context) error {
	return s.read.PingContext(ctx)
}

func (s *Store) Read(ctx context.Context, fn func(*Tx) error) error {
	return transact(ctx, s.read, s.Now, fn)
}

func (s *Store) Write(ctx context.Context, fn func(*Tx) error) error {
	var added []model.Event
	err := transact(ctx, s.write, s.Now, func(tx *Tx) error {
		err := fn(tx)
		added = tx.addedEvents
		return err
	})
	if err == nil {
		s.watchers.signal(added)
	}
	return s.explainFullDisk(err)
}

// explainFullDisk logs only the first of the writes that fail, and the first that succeeds again.
func (s *Store) explainFullDisk(err error) error {
	failure, isSQLite := errors.AsType[*sqlite.Error](err)
	switch {
	case isSQLite && failure.Code() == sqlite3.SQLITE_FULL:
		if !s.isFull.Swap(true) {
			log.Error("store", "write database failed, %v", err)
		}
		return fmt.Errorf("%w, %w", ErrDiskFull, err)
	case err == nil && s.isFull.Swap(false):
		log.OK("store", "database written again after a full disk")
	}
	return err
}

func transact(ctx context.Context, db *sql.DB, now func() time.Time, fn func(*Tx) error) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	if err := fn(&Tx{ctx: ctx, tx: tx, now: now()}); err != nil {
		return cmp.Or(ctx.Err(), err)
	}
	// database/sql rolls back when the context ends, and the commit then fails with ErrTxDone.
	if err := tx.Commit(); err != nil {
		return cmp.Or(ctx.Err(), err)
	}
	return nil
}

// Now is the same time for the whole transaction, read once the transaction has begun.
func (t *Tx) Now() time.Time { return t.now }

func (t *Tx) row(query string, args ...any) row {
	return row{t.tx.QueryRowContext(t.ctx, query, args...)}
}

func (t *Tx) exec(query string, args ...any) error {
	_, err := t.tx.ExecContext(t.ctx, query, args...)
	return err
}

// execOne reports ErrNotFound when the statement changes no row.
func (t *Tx) execOne(query string, args ...any) error {
	result, err := t.tx.ExecContext(t.ctx, query, args...)
	if err != nil {
		return err
	}
	changed, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if changed == 0 {
		return ErrNotFound
	}
	return nil
}

func list[T any](t *Tx, scan func(scanner, *T) error, query string, args ...any) ([]T, error) {
	rows, err := t.tx.QueryContext(t.ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()

	items := []T{}
	for rows.Next() {
		var item T
		if err := scan(rows, &item); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

type scanner interface{ Scan(dest ...any) error }

type row struct{ row *sql.Row }

func (r row) Scan(dest ...any) error {
	err := r.row.Scan(dest...)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	return err
}
