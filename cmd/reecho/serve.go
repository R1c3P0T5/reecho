package main

import (
	"cmp"
	"context"
	"errors"
	"net"
	"net/http"
	"os"
	"time"

	"github.com/spf13/cobra"

	"github.com/R1c3P0T5/reecho/internal/httpapi"
	"github.com/R1c3P0T5/reecho/internal/log"
)

const shutdownTimeout = 10 * time.Second

func serveCommand() *cobra.Command {
	var address string
	command := &cobra.Command{
		Use:   "serve",
		Short: "Run the server",
		Args:  cobra.NoArgs,
		RunE:  func(cmd *cobra.Command, _ []string) error { return serve(cmd.Context(), address) },
	}
	command.Flags().StringVar(&address, "addr", cmp.Or(os.Getenv("REECHO_ADDR"), "127.0.0.1:8080"),
		"address to listen on, or set REECHO_ADDR")
	return command
}

func serve(ctx context.Context, address string) error {
	log.Info("", "reecho %s", version())

	listener, err := (&net.ListenConfig{}).Listen(ctx, "tcp", address)
	if err != nil {
		return err
	}
	server := &http.Server{
		Handler:           httpapi.New(),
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

	log.Info("serve", "stopping")
	deadline, cancel := context.WithTimeout(context.WithoutCancel(ctx), shutdownTimeout)
	defer cancel()
	if err := server.Shutdown(deadline); err != nil {
		return errors.Join(err, server.Close())
	}
	log.OK("", "stopped")
	return nil
}
