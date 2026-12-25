package main

import (
	"cmp"
	"os"
	"path/filepath"

	"github.com/spf13/cobra"
)

func addDataDirFlag(command *cobra.Command, dataDir *string) {
	command.Flags().StringVar(dataDir, "data-dir", cmp.Or(os.Getenv("REECHO_DATA_DIR"), "data"),
		"directory of the database and the attachments, or set REECHO_DATA_DIR")
}

func databasePath(dir string) string { return filepath.Join(dir, "reecho.db") }

func attachmentDir(dir string) string { return filepath.Join(dir, "attachments") }
