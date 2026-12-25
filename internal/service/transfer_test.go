package service

import (
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestTransferCodesAreLimited(t *testing.T) {
	t.Parallel()
	var codes transferCodes[string]
	first, second := Actor{apiToken: &model.APIToken{ID: "first"}}, Actor{apiToken: &model.APIToken{ID: "second"}}
	now := time.Now()
	for range maxTransferCodesOfClient {
		if _, err := codes.issue(first, "", now); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := codes.issue(first, "", now); !errors.Is(err, ErrTooManyTransferCodes) {
		t.Errorf("a client got one code too many, %v", err)
	}
	code, err := codes.issue(second, "", now)
	if err != nil {
		t.Errorf("the codes of one client keep another from a code, %v", err)
	}
	if _, err := codes.find(code.Code, code.ExpiresAt); !errors.Is(err, ErrUnusableTransferCode) {
		t.Errorf("an expired code was found, %v", err)
	}
	for token := 2; token <= maxTransferCodesOfMember/maxTransferCodesOfClient; token++ {
		client := Actor{apiToken: &model.APIToken{ID: fmt.Sprint(token)}}
		for range maxTransferCodesOfClient {
			_, _ = codes.issue(client, "", now)
		}
	}
	// The member of these tokens has one code over the limit, from the token second.
	if _, err := codes.issue(Actor{apiToken: &model.APIToken{ID: "more"}}, "", now); !errors.Is(err, errTooManyCodesOfMember) {
		t.Errorf("a member got one code too many, %v", err)
	}
	other := Actor{user: model.User{ID: "other"}, apiToken: &model.APIToken{ID: "third"}}
	if _, err := codes.issue(other, "", now); err != nil {
		t.Errorf("the codes of one member keep another from a code, %v", err)
	}
	if _, err := codes.issue(first, "", now.Add(transferCodeLifetime)); err != nil || len(codes.byHash) != 1 {
		t.Errorf("%d codes stay after their end, %v", len(codes.byHash), err)
	}
}

func TestTransferOutlastsItsCode(t *testing.T) {
	t.Parallel()
	var codes transferCodes[string]
	client, now := Actor{apiToken: &model.APIToken{ID: "client"}}, time.Now()
	code, err := codes.issue(client, "", now)
	if err != nil {
		t.Fatal(err)
	}
	running, err := codes.find(code.Code, now)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := codes.issue(client, "", code.ExpiresAt); err != nil {
		t.Fatal(err)
	}
	if !codes.spend(running) {
		t.Error("an upload that ended after the end of its code is refused")
	}
	if codes.spend(running) {
		t.Error("two uploads with one code were both accepted")
	}
}
