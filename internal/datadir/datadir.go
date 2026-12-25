// Package datadir names the files of a data directory.
package datadir

import "path/filepath"

func Database(dir string) string { return filepath.Join(dir, "reecho.db") }

func Attachments(dir string) string { return filepath.Join(dir, "attachments") }

func ServerKey(dir string) string { return filepath.Join(dir, "server.key") }
