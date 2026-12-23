package main

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"github.com/spf13/cobra"

	"github.com/R1c3P0T5/reecho/internal/httpapi"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const shutdownTimeout = 10 * time.Second

func serveCommand() *cobra.Command {
	var address, dataDir string
	command := &cobra.Command{
		Use:   "serve",
		Short: "Run the server",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			return serve(cmd.Context(), address, dataDir)
		},
	}
	command.Flags().StringVar(&address, "addr", cmp.Or(os.Getenv("REECHO_ADDR"), "127.0.0.1:8080"),
		"address to listen on, or set REECHO_ADDR")
	command.Flags().StringVar(&dataDir, "data-dir", cmp.Or(os.Getenv("REECHO_DATA_DIR"), "data"),
		"directory of the database, or set REECHO_DATA_DIR")
	return command
}

func serve(ctx context.Context, address, dataDir string) error {
	log.Info("", "reecho %s", version())

	app, err := openService(ctx, dataDir)
	if err != nil {
		return err
	}
	defer func() { _ = app.Close() }()
	if err := createFirstUser(ctx, app); err != nil {
		return err
	}

	listener, err := (&net.ListenConfig{}).Listen(ctx, "tcp", address)
	if err != nil {
		return err
	}
	server := &http.Server{
		Handler:           httpapi.New(app),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}

	failed := make(chan error, 1)
	go func() { failed <- server.Serve(listener) }()
	log.OK("serve", "listening on http://%s", listener.Addr())

	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}

	log.Info("", "stopping")
	deadline, cancel := context.WithTimeout(context.WithoutCancel(ctx), shutdownTimeout)
	defer cancel()
	if err := server.Shutdown(deadline); err != nil {
		return errors.Join(fmt.Errorf("stop within %s, %w", shutdownTimeout, err), server.Close())
	}
	log.OK("", "stopped")
	return nil
}

func openService(ctx context.Context, dir string) (*service.Service, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, err
	}
	return service.Open(ctx, filepath.Join(dir, "reecho.db"))
}
