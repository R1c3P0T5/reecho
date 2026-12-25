package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/spf13/cobra"
	"golang.org/x/term"

	"github.com/R1c3P0T5/reecho/internal/datadir"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

func passwdCommand() *cobra.Command {
	var dataDir string
	command := &cobra.Command{
		Use:   "passwd <name>",
		Short: "Reset the password of an account",
		Long: "Reset the password of an account, end its sessions and require a password change at the next login.\n" +
			"The new password is read from the terminal, or as one line from standard input when that is not a terminal.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error { return passwd(cmd.Context(), dataDir, args[0]) },
	}
	addDataDirFlag(command, &dataDir)
	return command
}

func passwd(ctx context.Context, dataDir, name string) error {
	database := datadir.Database(dataDir)
	// service.Open creates a missing database.
	if _, err := os.Stat(database); err != nil {
		return fmt.Errorf("open the database of the server, %w", err)
	}
	password, err := readNewPassword(ctx, os.Stdin)
	if err != nil {
		return err
	}
	app, err := service.Open(ctx, service.Config{DatabasePath: database, AttachmentDir: datadir.Attachments(dataDir)})
	if err != nil {
		return err
	}
	defer func() { _ = app.Close() }()

	disabled, err := app.ResetPassword(ctx, name, password)
	if err != nil {
		return fmt.Errorf("reset the password of %s, %w", name, err)
	}
	log.OK("passwd", "reset the password of %s", name)
	if disabled {
		log.Warn("passwd", "the account %s stays disabled", name)
	}
	return nil
}

func readNewPassword(ctx context.Context, input *os.File) (string, error) {
	if !term.IsTerminal(int(input.Fd())) {
		line, err := bufio.NewReader(input).ReadString('\n')
		if err != nil && !errors.Is(err, io.EOF) {
			return "", err
		}
		return strings.TrimRight(line, "\r\n"), nil
	}

	password, err := promptPassword(ctx, input, "New password: ")
	if err != nil {
		return "", err
	}
	repeated, err := promptPassword(ctx, input, "Repeat the password: ")
	if err != nil {
		return "", err
	}
	if password != repeated {
		return "", errors.New("the passwords differ")
	}
	return password, nil
}

func promptPassword(ctx context.Context, terminal *os.File, prompt string) (string, error) {
	fd := int(terminal.Fd())
	state, err := term.GetState(fd)
	if err != nil {
		return "", err
	}
	fmt.Fprint(os.Stderr, prompt)
	defer fmt.Fprintln(os.Stderr)

	type result struct {
		password []byte
		err      error
	}
	done := make(chan result, 1)
	// ReadPassword cannot be canceled and leaves echo off until it returns.
	go func() {
		password, err := term.ReadPassword(fd)
		done <- result{password, err}
	}()

	select {
	case r := <-done:
		return string(r.password), r.err
	case <-ctx.Done():
		return "", errors.Join(ctx.Err(), term.Restore(fd, state))
	}
}
