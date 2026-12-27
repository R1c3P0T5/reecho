// Package backup copies, checks and restores data directories.
// A backup has the layout of a data directory, without the server key.
package backup

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/datadir"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// ErrIncomplete reports a backup that lacks content, which the data directory did not give.
var ErrIncomplete = errors.New("incomplete")

// tests change the data directory here.
var afterSnapshot = func() {}

// Summary counts what a backup holds.
type Summary struct {
	Attachments int
	Bytes       int64
	// SealedCredentials need the server key, which a backup does not hold.
	SealedCredentials int
	// Missing counts the content that is lost, damaged or unreadable.
	Missing int
}

// Write backs up the data directory to target, which must not exist. A server may use the directory meanwhile.
// Content that cannot be read is left out: target then exists and the error is ErrIncomplete.
func Write(ctx context.Context, dataDir, target string) (summary Summary, err error) {
	// SQLite would report a missing database less clearly.
	if _, err := os.Stat(datadir.Database(dataDir)); err != nil {
		return summary, fmt.Errorf("open the database of the server, %w", err)
	}
	err = publish(target, dataDir, func(staging string) error {
		summary, err = snapshot(ctx, dataDir, staging)
		return err
	})
	if err == nil && summary.Missing > 0 {
		err = fmt.Errorf("%s is %w: %d of %d attachment files are left out",
			target, ErrIncomplete, summary.Missing, summary.Attachments+summary.Missing)
	}
	return summary, err
}

// Record notes in the system log of the data directory that a backup of it succeeded.
func Record(ctx context.Context, dataDir string) error {
	return store.RecordBackup(ctx, datadir.Database(dataDir))
}

// snapshot copies the database and then the content that the copy names. The server may delete
// that content in between, and then a newer snapshot no longer names it.
// Content that fails in two snapshots in a row is left out.
func snapshot(ctx context.Context, dataDir, staging string) (Summary, error) {
	database := datadir.Database(staging)
	sizes := map[blob.Hash]int64{}
	lost := map[blob.Hash]error{}
	missedBefore := map[blob.Hash]bool{}
	for {
		if err := os.Remove(database); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return Summary{}, err
		}
		if err := store.Snapshot(ctx, datadir.Database(dataDir), database); err != nil {
			return Summary{}, fmt.Errorf("copy database %s, %w", datadir.Database(dataDir), err)
		}
		contents, err := store.Inspect(ctx, database)
		if err != nil {
			return Summary{}, fmt.Errorf("check copy of database %s, %w", datadir.Database(dataDir), err)
		}
		afterSnapshot()

		missed := map[blob.Hash]bool{}
		for _, content := range contents.Content {
			hash, err := parseHash(content.SHA256)
			if err != nil {
				return Summary{}, err
			}
			if _, copied := sizes[hash]; copied || lost[hash] != nil {
				continue
			}
			if err := ctx.Err(); err != nil {
				return Summary{}, err
			}
			size, err := blob.Copy(datadir.Attachments(dataDir), datadir.Attachments(staging), hash)
			var unread *blob.SourceError
			switch {
			case errors.As(err, &unread) && !missedBefore[hash]:
				missed[hash] = true
			case errors.As(err, &unread):
				lost[hash] = err
			case err != nil:
				return Summary{}, fmt.Errorf("copy attachment %s, %w", hash, err)
			default:
				sizes[hash] = size
			}
		}
		if len(missed) == 0 {
			return count(contents, sizes, lost)
		}
		missedBefore = missed
	}
}

func count(contents store.Contents, sizes map[blob.Hash]int64, lost map[blob.Hash]error) (Summary, error) {
	summary := Summary{SealedCredentials: contents.SealedCredentials}
	for _, content := range contents.Content {
		hash, err := parseHash(content.SHA256)
		if err != nil {
			return summary, err
		}
		if err := lost[hash]; err != nil {
			logUnread(content, err)
			summary.Missing++
			continue
		}
		summary.Attachments++
		summary.Bytes += sizes[hash]
	}
	return summary, nil
}

func logUnread(content store.Content, err error) {
	for _, file := range content.Files {
		if file.CompetitionID != "" {
			log.Error("backup", "read logo of competition %q (%s) failed, %v", file.Competition, file.CompetitionID, err)
			continue
		}
		if file.UserID != "" {
			log.Error("backup", "read profile picture of user %q (%s) failed, %v", file.User, file.UserID, err)
			continue
		}
		log.Error("backup", "read attachment %q version %d of challenge %q (%s) failed, %v",
			file.Name, file.Version, file.Challenge, file.ChallengeID, err)
	}
}

// Verify checks that the database of a backup is sound and that all content it names is there.
func Verify(ctx context.Context, dir string) (Summary, error) {
	contents, err := inspect(ctx, dir)
	if err != nil {
		return Summary{}, err
	}
	summary, err := forEachContent(ctx, contents, func(hash blob.Hash) (int64, error) {
		return blob.Check(datadir.Attachments(dir), hash, io.Discard)
	})
	if err == nil && summary.Missing > 0 {
		err = missingIn(dir, summary)
	}
	return summary, err
}

// Restore makes dataDir, which must not exist, from a backup, and checks it like Verify.
// With allowMissing, it restores a backup that lacks content without it.
func Restore(ctx context.Context, backupDir, dataDir string, allowMissing bool) (summary Summary, err error) {
	if _, err := os.Stat(datadir.Database(backupDir)); err != nil {
		return summary, fmt.Errorf("open the database of the backup, %w", err)
	}
	err = publish(dataDir, backupDir, func(staging string) error {
		contents, err := inspect(ctx, backupDir)
		if err != nil {
			return err
		}
		if err := copyFile(datadir.Database(backupDir), datadir.Database(staging)); err != nil {
			return fmt.Errorf("copy database %s, %w", datadir.Database(backupDir), err)
		}
		summary, err = forEachContent(ctx, contents, func(hash blob.Hash) (int64, error) {
			return blob.Copy(datadir.Attachments(backupDir), datadir.Attachments(staging), hash)
		})
		if err == nil && summary.Missing > 0 && !allowMissing {
			err = fmt.Errorf("%w, restore the rest with --allow-missing", missingIn(backupDir, summary))
		}
		return err
	})
	return summary, err
}

func missingIn(dir string, summary Summary) error {
	return fmt.Errorf("%d of %d attachment files are missing or damaged in %s",
		summary.Missing, summary.Attachments+summary.Missing, dir)
}

// A server that ran on a backup leaves changes in the -wal file, which Inspect does not read.
func checkUnused(dir string) error {
	wal := datadir.Database(dir) + "-wal"
	if _, err := os.Stat(wal); !errors.Is(err, fs.ErrNotExist) {
		return errors.Join(err, fmt.Errorf("%s exists, so a server has used the backup as its data directory", wal))
	}
	return nil
}

func inspect(ctx context.Context, dir string) (store.Contents, error) {
	if err := checkUnused(dir); err != nil {
		return store.Contents{}, err
	}
	contents, err := store.Inspect(ctx, datadir.Database(dir))
	if err != nil {
		return contents, fmt.Errorf("check database %s, %w", datadir.Database(dir), err)
	}
	return contents, nil
}

// forEachContent reports every file that read cannot get, not only the first.
func forEachContent(
	ctx context.Context, contents store.Contents, read func(blob.Hash) (int64, error),
) (Summary, error) {
	summary := Summary{SealedCredentials: contents.SealedCredentials}
	for _, content := range contents.Content {
		if err := ctx.Err(); err != nil {
			return summary, err
		}
		hash, err := parseHash(content.SHA256)
		if err != nil {
			return summary, err
		}
		size, err := read(hash)
		var unread *blob.SourceError
		if errors.As(err, &unread) {
			logUnread(content, err)
			summary.Missing++
			continue
		}
		if err != nil {
			return summary, fmt.Errorf("copy attachment %s, %w", hash, err)
		}
		summary.Attachments++
		summary.Bytes += size
	}
	return summary, nil
}

func parseHash(text string) (blob.Hash, error) {
	hash, ok := blob.ParseHash(text)
	if !ok {
		return hash, fmt.Errorf("the database names content %q, which is no SHA-256", text)
	}
	return hash, nil
}
