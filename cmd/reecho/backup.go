package main

import (
	"context"
	"errors"
	"fmt"

	"github.com/spf13/cobra"

	"github.com/R1c3P0T5/reecho/internal/backup"
	"github.com/R1c3P0T5/reecho/internal/datadir"
	"github.com/R1c3P0T5/reecho/internal/log"
)

func backupCommand() *cobra.Command {
	var dataDir string
	command := &cobra.Command{
		Use:   "backup <directory>",
		Short: "Back up the database and the attachments, also while the server runs",
		Long: "Back up the database and the attachments into a new directory, also while the server runs.\n" +
			"The backup holds flags and password hashes. It does not hold server.key.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error { return writeBackup(cmd.Context(), dataDir, args[0]) },
	}
	addDataDirFlag(command, &dataDir)
	return command
}

func writeBackup(ctx context.Context, dataDir, target string) error {
	summary, err := backup.Write(ctx, dataDir, target)
	if err != nil && !errors.Is(err, backup.ErrIncomplete) {
		return err
	}
	if err == nil {
		log.OK("backup", "wrote %s with %s", target, describe(summary))
		if err := backup.Record(ctx, dataDir); err != nil {
			log.Warn("backup", "record backup in the system log failed, the backup is complete, %v", err)
		}
	}
	if summary.SealedCredentials > 0 {
		log.Warn("backup", "%d CTFd credentials in the backup open only with %s: keep a copy of it apart from the backup",
			summary.SealedCredentials, datadir.ServerKey(dataDir))
	}
	return err
}

func restoreCommand() *cobra.Command {
	var dataDir string
	var check, allowMissing bool
	command := &cobra.Command{
		Use:   "restore <backup>",
		Short: "Make a new data directory from a backup",
		Long: "Check a backup and make a data directory from it. The data directory must not exist:\n" +
			"stop the server and move its old one away first.\n" +
			"With --check, only check the backup: nothing is created and --data-dir is ignored.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			if check {
				return checkBackup(cmd.Context(), args[0])
			}
			return restore(cmd.Context(), args[0], dataDir, allowMissing)
		},
	}
	addDataDirFlag(command, &dataDir)
	command.Flags().BoolVar(&check, "check", false, "check the backup without restoring it")
	command.Flags().BoolVar(&allowMissing, "allow-missing", false,
		"restore a backup that lacks attachments without them")
	command.MarkFlagsMutuallyExclusive("check", "allow-missing")
	return command
}

func checkBackup(ctx context.Context, dir string) error {
	summary, err := backup.Verify(ctx, dir)
	if err != nil {
		return err
	}
	log.OK("backup", "verified %s with %s", dir, describe(summary))
	return nil
}

func restore(ctx context.Context, backupDir, dataDir string, allowMissing bool) error {
	summary, err := backup.Restore(ctx, backupDir, dataDir, allowMissing)
	if err != nil {
		return err
	}
	if summary.Missing > 0 {
		log.Warn("backup", "restored %s with %s, without %d missing or damaged attachment files",
			dataDir, describe(summary), summary.Missing)
	} else {
		log.OK("backup", "restored %s with %s", dataDir, describe(summary))
	}
	if summary.SealedCredentials > 0 {
		log.Warn("backup", "%d CTFd credentials stay unusable without their key: copy it to %s before the server starts",
			summary.SealedCredentials, datadir.ServerKey(dataDir))
	}
	return nil
}

func describe(summary backup.Summary) string {
	return fmt.Sprintf("%d attachments, %.1f MiB", summary.Attachments, float64(summary.Bytes)/(1<<20))
}
