package main

import (
	"context"
	"os"
	"os/signal"
	"syscall"

	"github.com/spf13/cobra"

	"github.com/R1c3P0T5/reecho/internal/log"
)

func main() {
	// Without this, writing to a closed standard output or error kills the process.
	signal.Ignore(syscall.SIGPIPE)
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	// After the first signal, a second one kills the process.
	context.AfterFunc(ctx, stop)

	root := &cobra.Command{
		Use:           "reecho",
		Short:         "Share CTF progress between teammates and their agents",
		Version:       version(),
		SilenceUsage:  true,
		SilenceErrors: true,
	}
	root.AddCommand(serveCommand(), passwdCommand(), backupCommand(), verifyBackupCommand(), restoreCommand())
	if err := root.ExecuteContext(ctx); err != nil {
		log.Error("", "%v", err)
		os.Exit(1)
	}
}
