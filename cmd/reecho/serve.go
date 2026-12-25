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
	"net/netip"
	"os"
	"strings"
	"time"

	"github.com/spf13/cobra"

	"github.com/R1c3P0T5/reecho/internal/datadir"
	"github.com/R1c3P0T5/reecho/internal/httpapi"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const shutdownTimeout = 10 * time.Second

// Leaves time to answer a request whose body does not arrive.
const stoppedReadTimeout = 5 * time.Second

func serveCommand() *cobra.Command {
	var address, dataDir string
	var insecureCookie bool
	var ctfdNetworks []string
	command := &cobra.Command{
		Use:   "serve",
		Short: "Run the server",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			return serve(cmd.Context(), address, dataDir, insecureCookie, ctfdNetworks)
		},
	}
	command.Flags().StringVar(&address, "addr", cmp.Or(os.Getenv("REECHO_ADDR"), "127.0.0.1:8080"),
		"address to listen on, or set REECHO_ADDR")
	addDataDirFlag(command, &dataDir)
	command.Flags().BoolVar(&insecureCookie, "insecure-cookie", false,
		"let browsers send the session cookie over plain HTTP, for development only")
	command.Flags().StringSliceVar(&ctfdNetworks, "ctfd-network", strings.Fields(os.Getenv("REECHO_CTFD_NETWORKS")),
		"network such as 10.0.0.0/8 that holds a CTFd at addresses that are not public, repeatable, "+
			"or set REECHO_CTFD_NETWORKS to a list separated by spaces")
	return command
}

func serve(ctx context.Context, address, dataDir string, insecureCookie bool, ctfdNetworks []string) error {
	log.Info("", "reecho %s", version())

	if insecureCookie {
		log.Warn("serve", "the session cookie is sent over plain HTTP")
	}
	networks, err := parseNetworks(ctfdNetworks)
	if err != nil {
		return err
	}
	if len(networks) > 0 {
		log.Warn("serve", "CTFd connections may reach the non-public networks %s", strings.Join(ctfdNetworks, ", "))
	}
	app, err := openService(ctx, dataDir, networks)
	if err != nil {
		return err
	}
	defer func() { _ = app.Close() }()
	if err := createFirstUser(ctx, app); err != nil {
		return err
	}

	// No sync starts in a server that cannot listen.
	listener, err := (&net.ListenConfig{}).Listen(ctx, "tcp", address)
	if err != nil {
		return err
	}
	defer func() { _ = listener.Close() }()
	// The listener proves that no other server runs at this address, whose uploads this would remove.
	if err := app.CleanAttachmentDir(ctx); err != nil {
		log.Warn("serve", "clean attachment directory failed, %v", err)
	}

	background, stopBackground := context.WithCancel(ctx)
	syncsStopped := make(chan struct{})
	go func() {
		defer close(syncsStopped)
		app.SyncCTFdSources(background)
	}()
	// The syncs must end before the database closes.
	stopSyncs := func() {
		stopBackground()
		select {
		case <-syncsStopped:
		case <-time.After(shutdownTimeout):
			log.Warn("serve", "CTFd syncs still run after %s", shutdownTimeout)
		}
	}
	defer stopSyncs()
	var active activeConnections
	server := &http.Server{
		ConnState:         active.track,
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
	app.Stop()
	active.limitReads(stoppedReadTimeout)
	deadline, cancel := context.WithTimeout(context.WithoutCancel(ctx), shutdownTimeout)
	defer cancel()
	if err := server.Shutdown(deadline); err != nil {
		return errors.Join(fmt.Errorf("stop within %s, %w", shutdownTimeout, err), server.Close())
	}
	stopSyncs()
	log.OK("", "stopped")
	return nil
}

func openService(ctx context.Context, dir string, ctfdNetworks []netip.Prefix) (*service.Service, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, err
	}
	return service.Open(ctx, service.Config{
		DatabasePath:  datadir.Database(dir),
		AttachmentDir: datadir.Attachments(dir),
		KeyPath:       datadir.ServerKey(dir),
		CTFdNetworks:  ctfdNetworks,
	})
}

func parseNetworks(texts []string) ([]netip.Prefix, error) {
	networks := make([]netip.Prefix, 0, len(texts))
	for _, text := range texts {
		network, err := netip.ParsePrefix(text)
		if err != nil {
			return nil, fmt.Errorf("read network %q of --ctfd-network, %w", text, err)
		}
		networks = append(networks, network.Masked())
	}
	return networks, nil
}

type serverErrorWriter struct{}

func (serverErrorWriter) Write(message []byte) (int, error) {
	log.Error("serve", "%s", bytes.TrimSpace(message))
	return len(message), nil
}
