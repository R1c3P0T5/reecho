package main

import (
	"cmp"
	"context"
	"crypto/rand"
	"fmt"
	"os"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

func createFirstUser(ctx context.Context, s *service.Service) error {
	name := cmp.Or(os.Getenv("REECHO_ADMIN_NAME"), "admin")
	chosen := os.Getenv("REECHO_ADMIN_PASSWORD")
	password := cmp.Or(chosen, rand.Text())

	created, err := s.CreateFirstUser(ctx, name, password)
	if err != nil {
		return fmt.Errorf("create first account from REECHO_ADMIN_NAME and REECHO_ADMIN_PASSWORD, %w", err)
	}
	if !created {
		return nil
	}
	log.OK("serve", "created administrator %s", name)
	if chosen != "" {
		return nil
	}
	_, err = fmt.Printf("\nName:     %s\nPassword: %s\n\n"+
		"The password is shown only once and must be changed at the first login.\n\n", name, password)
	if err != nil {
		return fmt.Errorf("print the password, %w, set a new one with: reecho passwd %s", err, name)
	}
	return nil
}
