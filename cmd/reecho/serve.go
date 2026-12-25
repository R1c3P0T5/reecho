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
	"sync"
	"time"

	"github.com/spf13/cobra"
	"github.com/spf13/pflag"

	"github.com/R1c3P0T5/reecho/internal/datadir"
	"github.com/R1c3P0T5/reecho/internal/httpapi"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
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
			facts := service.ServerFacts{Version: version(), Flags: flagsOf(cmd), InsecureCookie: insecureCookie}
			return serve(cmd.Context(), address, dataDir, facts, ctfdNetworks)
		},
	}
	command.Flags().StringVar(&address, "addr", cmp.Or(os.Getenv("REECHO_ADDR"), "127.0.0.1:8080"),
		"address to listen on, or set REECHO_ADDR")
	addDataDirFlag(command, &dataDir)
	command.Flags().BoolVar(&insecureCookie, "insecure-cookie", false,
		"let browsers send the session cookie over plain HTTP, for development only")
	command.Flags().StringSliceVar(&ctfdNetworks, "platform-network", strings.Fields(os.Getenv("REECHO_PLATFORM_NETWORKS")),
		"network such as 127.0.0.1/32 that CTFd connections reach although it is refused by default, repeatable, "+
			"or set REECHO_PLATFORM_NETWORKS to a list separated by spaces")
	return command
}

func flagsOf(command *cobra.Command) (flags []model.ServerFlag) {
	command.Flags().VisitAll(func(flag *pflag.Flag) {
		value := flag.Value.String()
		if list, isList := flag.Value.(pflag.SliceValue); isList {
			value = strings.Join(list.GetSlice(), ",")
		}
		if flag.Name != "help" && value != "" {
			flags = append(flags, model.ServerFlag{Name: flag.Name, Value: value})
		}
	})
	return flags
}

func serve(
	ctx context.Context, address, dataDir string, facts service.ServerFacts, ctfdNetworks []string,
) error {
	insecureCookie := facts.InsecureCookie
	log.Info("", "reecho %s", version())

	if insecureCookie {
		log.Warn("serve", "the session cookie is sent over plain HTTP")
	}
	networks, err := parseNetworks(ctfdNetworks)
	if err != nil {
		return err
	}
	if len(networks) > 0 {
		log.Warn("serve", "CTFd connections may also reach the networks %s", log.Public(strings.Join(ctfdNetworks, ", ")))
	}
	app, err := openService(ctx, dataDir, service.Config{CTFdNetworks: networks, Server: facts})
	if err != nil {
		return err
	}
	if err := createFirstUser(ctx, app); err != nil {
		return errors.Join(err, app.Close())
	}

	// No sync starts in a server that cannot listen.
	listener, err := (&net.ListenConfig{}).Listen(ctx, "tcp", address)
	if err != nil {
		return errors.Join(err, app.Close())
	}
	defer func() { _ = listener.Close() }()
	// The listener proves that no other server runs at this address, whose uploads this would remove.
	if err := app.CleanAttachmentDir(ctx); err != nil {
		log.Warn("serve", "clean attachment directory failed, %v", err)
	}

	app.ReadStoredImages()

	background, stopBackground := context.WithCancel(ctx)
	defer stopBackground()
	var tasks sync.WaitGroup
	tasks.Go(func() { app.SyncCTFdSources(background) })
	tasks.Go(func() { app.PurgeDeleted(background) })
	var active activeConnections
	server := &http.Server{
		ConnState:         active.track,
		Handler:           httpapi.New(background, app, insecureCookie),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		IdleTimeout:       2 * time.Minute,
		ErrorLog:          stdlog.New(serverErrorWriter{}, "", 0),
	}

	failed := make(chan error, 1)
	go func() { failed <- server.Serve(listener) }()
	log.OK("serve", "listening on http://%s", listener.Addr())

	select {
	case err = <-failed:
	case <-ctx.Done():
		log.Info("", "stopping")
	}
	stopBackground()
	app.Stop()
	active.limitReads(stoppedReadTimeout)
	// The tasks must end before the database closes.
	finish := func() {
		tasks.Wait()
		_ = app.Close()
	}
	if err := errors.Join(err, stop(server, finish, shutdownTimeout)); err != nil {
		return err
	}
	log.OK("", "stopped")
	return nil
}

// openService fills in the paths of the data directory.
func openService(ctx context.Context, dir string, config service.Config) (*service.Service, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, err
	}
	config.DatabasePath = datadir.Database(dir)
	config.AttachmentDir = datadir.Attachments(dir)
	config.KeyPath = datadir.ServerKey(dir)
	return service.Open(ctx, config)
}

func parseNetworks(texts []string) ([]netip.Prefix, error) {
	networks := make([]netip.Prefix, 0, len(texts))
	for _, text := range texts {
		network, err := netip.ParsePrefix(text)
		if err != nil {
			return nil, fmt.Errorf("read network %q of --platform-network, %w", text, err)
		}
		networks = append(networks, network.Masked())
	}
	return networks, nil
}

type serverErrorWriter struct{}

func (serverErrorWriter) Write(message []byte) (int, error) {
	log.Error("serve", "HTTP server reported: %s", bytes.TrimSpace(message))
	return len(message), nil
}
