package store

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"os"
	"time"
)

// Snapshot writes the database as of one moment to a new file, while others read and write it.
// Unlike Open, it does not migrate, so that it can run beside a server of another version.
func Snapshot(ctx context.Context, path, target string) (err error) {
	// VACUUM INTO accepts an empty file, which keeps the copy private from the start.
	file, err := os.OpenFile(target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600) //nolint:gosec // the operator chooses the path
	if err != nil {
		return err
	}
	if err := file.Close(); err != nil {
		return err
	}
	// Writable, because a database that a crash left needs recovery before a read.
	db, err := connect(path, 1, url.Values{"mode": {"rw"}})
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, db.Close()) }()
	// One read transaction, which blocks no writer in WAL mode. The online backup API
	// instead starts over after each write of another process.
	_, err = db.ExecContext(ctx, "VACUUM INTO ?", target)
	return err
}

type Contents struct {
	// Content is the attachment content that the database names.
	Content []Content
	// SealedCredentials are those that only the server key opens.
	SealedCredentials int
}

type Content struct {
	SHA256 string
	// Files are the attachment versions that have this content.
	Files []ContentFile
}

// ContentFile is one version of an attachment of a challenge, the logo of a competition or the picture of a user.
type ContentFile struct {
	ChallengeID, Challenge, Name string
	Version                      int64
	// CompetitionID and Competition are set for a logo alone.
	CompetitionID, Competition string
	// UserID and User are set for a profile picture alone.
	UserID, User string
}

// Inspect checks a database that nothing writes and tells what else it needs. It changes no file.
func Inspect(ctx context.Context, path string) (contents Contents, err error) {
	if _, err := os.Stat(path); errors.Is(err, fs.ErrNotExist) {
		return contents, err
	}
	// immutable keeps SQLite from creating -wal and -shm files beside it.
	db, err := connect(path, 1, url.Values{"mode": {"ro"}, "immutable": {"1"}})
	if err != nil {
		return contents, err
	}
	defer func() { err = errors.Join(err, db.Close()) }()
	err = transact(ctx, db, time.Now, func(tx *Tx) error {
		contents, err = tx.inspect()
		return err
	})
	return contents, err
}

func (t *Tx) inspect() (contents Contents, err error) {
	if err := t.checkSchemaVersion(); err != nil {
		return contents, err
	}
	var result string
	if err := t.row("PRAGMA integrity_check(1)").Scan(&result); err != nil {
		return contents, err
	}
	if result != "ok" {
		return contents, fmt.Errorf("integrity check failed, %s", result)
	}
	if err := t.checkForeignKeys(); err != nil {
		return contents, err
	}

	// A database of an older version may lack the tables.
	if has, err := t.hasTable("attachment_versions"); err != nil {
		return contents, err
	} else if has {
		if contents.Content, err = t.contentWithFiles(); err != nil {
			return contents, err
		}
	}
	// A backup is inspected before its migration, so an older one has the former name.
	for _, table := range []string{"platform_connections", "ctfd_sources"} {
		has, err := t.hasTable(table)
		if err != nil {
			return contents, err
		}
		if !has {
			continue
		}
		if err := t.row("SELECT count(*) FROM " + table).Scan(&contents.SealedCredentials); err != nil {
			return contents, err
		}
	}
	return contents, nil
}

// contentWithFiles lists a picture of a challenge text as a file named "picture".
func (t *Tx) contentWithFiles() ([]Content, error) {
	hasPictures, err := t.hasTable("challenge_pictures")
	if err != nil {
		return nil, err
	}
	hasLogos, err := t.hasColumn("competitions", "logo_sha256")
	if err != nil {
		return nil, err
	}
	hasUserPictures, err := t.hasColumn("users", "picture_sha256")
	if err != nil {
		return nil, err
	}
	type row struct {
		sha256 string
		file   ContentFile
	}
	query := `SELECT v.sha256, c.id, c.name, a.name, v.version, '', '', '', '' FROM attachment_versions v
		JOIN attachments a ON a.id = v.attachment_id
		JOIN challenges c ON c.id = a.challenge_id`
	if hasPictures {
		query += ` UNION ALL SELECT p.sha256, c.id, c.name, 'picture', 1, '', '', '', '' FROM challenge_pictures p
			JOIN challenges c ON c.id = p.challenge_id WHERE p.sha256 IS NOT NULL`
	}
	if hasLogos {
		query += ` UNION ALL SELECT logo_sha256, '', '', '', 0, id, name, '', '' FROM competitions WHERE logo_sha256 IS NOT NULL`
	}
	if hasUserPictures {
		query += ` UNION ALL SELECT picture_sha256, '', '', '', 0, '', '', id, name FROM users WHERE picture_sha256 IS NOT NULL`
	}
	rows, err := list(t, func(s scanner, r *row) error {
		return s.Scan(&r.sha256, &r.file.ChallengeID, &r.file.Challenge, &r.file.Name, &r.file.Version,
			&r.file.CompetitionID, &r.file.Competition, &r.file.UserID, &r.file.User)
	}, query+" ORDER BY 1, 2, 4, 5, 6, 8")
	if err != nil {
		return nil, err
	}
	var content []Content
	for _, r := range rows {
		if len(content) == 0 || content[len(content)-1].SHA256 != r.sha256 {
			content = append(content, Content{SHA256: r.sha256})
		}
		last := &content[len(content)-1]
		last.Files = append(last.Files, r.file)
	}
	return content, nil
}

func (t *Tx) checkSchemaVersion() error {
	names, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		return err
	}
	var version int
	if err := t.row("PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	if version == 0 {
		return errors.New("the database holds no Reecho data")
	}
	if version > len(names) {
		return newerSchema(version, len(names))
	}
	return nil
}

func (t *Tx) hasColumn(table, name string) (has bool, err error) {
	err = t.row("SELECT EXISTS (SELECT 1 FROM pragma_table_info(?) WHERE name = ?)", table, name).Scan(&has)
	return has, err
}

func (t *Tx) hasTable(name string) (has bool, err error) {
	err = t.row("SELECT EXISTS (SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = ?)", name).Scan(&has)
	return has, err
}
