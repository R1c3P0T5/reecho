package store

import (
	"context"
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"time"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Dropping a parent table deletes its child rows unless foreign keys are off before the transaction.
func migrate(ctx context.Context, path string, files fs.FS) (err error) {
	db, err := connect(path, 1, url.Values{
		"_txlock":       {"immediate"},
		"_journal_mode": {"WAL"},
		"_foreign_keys": {"off"},
	})
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, db.Close()) }()
	return transact(ctx, db, time.Now, func(tx *Tx) error { return tx.applyMigrations(files) })
}

func (t *Tx) applyMigrations(files fs.FS) error {
	names, err := fs.Glob(files, "migrations/*.sql")
	if err != nil {
		return err
	}
	// The schema version is the number of files applied, in name order.
	var version int
	if err := t.row("PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	if version > len(names) {
		return newerSchema(version, len(names))
	}
	if version == len(names) {
		return nil
	}

	for _, name := range names[version:] {
		script, err := fs.ReadFile(files, name)
		if err != nil {
			return err
		}
		if err := t.exec(string(script)); err != nil {
			return fmt.Errorf("%s, %w", name, err)
		}
	}
	if err := t.checkForeignKeys(); err != nil {
		return fmt.Errorf("check migrated database, %w", err)
	}
	return t.exec(fmt.Sprintf("PRAGMA user_version = %d", len(names)))
}

func (t *Tx) checkForeignKeys() error {
	var broken int
	if err := t.row("SELECT count(*) FROM pragma_foreign_key_check").Scan(&broken); err != nil {
		return err
	}
	if broken > 0 {
		return fmt.Errorf("%d rows have a broken foreign key", broken)
	}
	return nil
}

func newerSchema(version, newest int) error {
	return fmt.Errorf("schema version %d is newer than %d, the newest this binary supports", version, newest)
}
