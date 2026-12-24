package main

import (
	"bytes"
	"cmp"
	"context"
	"errors"
	"fmt"
	stdlog "log"
	"net"
	"net/http"
	"os"
	"time"

	"github.com/spf13/cobra"

	"github.com/R1c3P0T5/reecho/internal/httpapi"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const shutdownTimeout = 10 * time.Second

func serveCommand() *cobra.Command {
	var address, dataDir string
	var insecureCookie bool
	command := &cobra.Command{
		Use:   "serve",
		Short: "Run the server",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			return serve(cmd.Context(), address, dataDir, insecureCookie)
		},
	}
	command.Flags().StringVar(&address, "addr", cmp.Or(os.Getenv("REECHO_ADDR"), "127.0.0.1:8080"),
		"address to listen on, or set REECHO_ADDR")
	addDataDirFlag(command, &dataDir)
	command.Flags().BoolVar(&insecureCookie, "insecure-cookie", false,
		"let browsers send the session cookie over plain HTTP, for development only")
	return command
}

func serve(ctx context.Context, address, dataDir string, insecureCookie bool) error {
	log.Info("", "reecho %s", version())

	if insecureCookie {
		log.Warn("serve", "the session cookie is sent over plain HTTP")
	}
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
		Handler:           httpapi.New(ctx, app, insecureCookie),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		IdleTimeout:       2 * time.Minute,
		ErrorLog:          stdlog.New(serverErrorWriter{}, "", 0),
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
	return service.Open(ctx, service.Config{DatabasePath: databasePath(dir)})
}

type serverErrorWriter struct{}

func (serverErrorWriter) Write(message []byte) (int, error) {
	log.Error("serve", "%s", bytes.TrimSpace(message))
	return len(message), nil
}
