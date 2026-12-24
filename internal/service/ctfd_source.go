package service

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	ctfdRequestTimeout       = 15 * time.Second
	maxCTFdResponseBytes     = 4 * 1024 * 1024
	maxCTFdURLCharacters     = 500
	maxCTFdCredentialBytes   = 4096
	maxCTFdAccountCharacters = 100
)

var (
	ErrInvalidCTFdURL = fmt.Errorf(
		"the CTFd address must be an http or https URL of at most %d characters, without user, query or fragment",
		maxCTFdURLCharacters)
	ErrInvalidCTFdCredential = fmt.Errorf(
		"the credential must be an access token or the value of the session cookie: at most %d visible ASCII characters, "+
			`none of them ; , " or \`, maxCTFdCredentialBytes)
	ErrCTFdSourceNotFound = errors.New("the competition has no CTFd connection")
)

// CTFdError is why CTFd did not accept a connection. Its text holds nothing that CTFd sent.
type CTFdError struct {
	Reason ctfd.Reason
}

func (e *CTFdError) Error() string {
	return ctfdFailures[e.Reason]
}

var ctfdFailures = map[ctfd.Reason]string{
	ctfd.CredentialRejected: "CTFd, or a proxy in front of it, rejected the credential",
	ctfd.Forbidden:          "CTFd does not let this account read",
	ctfd.Redirected:         "the address redirects: CTFd is not set up there, or the account has no team",
	ctfd.RateLimited:        "CTFd limits the requests of the server, try again later",
	ctfd.ServerError:        "CTFd reported a server error",
	ctfd.UnexpectedResponse: "the address does not respond as CTFd does",
	ctfd.TooLarge:           "the response of CTFd is too large",
	ctfd.Unreachable:        "the server cannot reach the address",
	ctfd.AddressNotAllowed:  "the address is not public, and the server reaches no other unless its administrator allows the network",
}

func (s *Service) CTFdSource(
	ctx context.Context, actor Actor, competitionID string,
) (source model.CTFdSource, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeCompetition(tx, actor, viewCTFd, competitionID); err != nil {
			return err
		}
		source, err = ctfdSource(tx, competitionID)
		return err
	})
	return source, err
}

func (s *Service) CTFdOverview(
	ctx context.Context, actor Actor, competitionID string,
) (overview model.CTFdOverview, err error) {
	overview.ServerKeyMissing = s.key == nil
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeCompetition(tx, actor, viewCTFd, competitionID); err != nil {
			return err
		}
		source, err := ctfdSource(tx, competitionID)
		if errors.Is(err, ErrCTFdSourceNotFound) {
			return nil
		}
		overview.Source = &source
		return err
	})
	return overview, err
}

// SetCTFdSource reads the account from CTFd first, and stores nothing unless CTFd accepts the credential.
func (s *Service) SetCTFdSource(
	ctx context.Context, actor Actor, competitionID string, input model.CTFdSourceInput,
) (source model.CTFdSource, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		_, err := authorizeCompetition(tx, actor, manageCTFd, competitionID)
		return err
	})
	if err != nil {
		return model.CTFdSource{}, err
	}
	if input.URL, err = normalizeCTFdURL(input.URL); err != nil {
		return model.CTFdSource{}, err
	}
	if !isCTFdCredential(input) {
		return model.CTFdSource{}, ErrInvalidCTFdCredential
	}
	if s.key == nil {
		return model.CTFdSource{}, ErrServerKeyMissing
	}
	var account string
	err = s.whileRunning(ctx, func(ctx context.Context) error {
		account, err = s.ctfd.Account(ctx, ctfd.Source{
			URL: input.URL, Kind: ctfd.CredentialKind(input.CredentialKind), Secret: input.Credential,
		})
		return err
	})
	if failure, ok := errors.AsType[*ctfd.Error](err); ok {
		return model.CTFdSource{}, &CTFdError{failure.Reason}
	}
	if err != nil {
		return model.CTFdSource{}, err
	}

	source = model.CTFdSource{
		CompetitionID: competitionID, URL: input.URL, CredentialKind: input.CredentialKind,
		Account: cleanLine(account, maxCTFdAccountCharacters),
	}
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, manageCTFd, competitionID)
		if err != nil {
			return err
		}
		change := "replaced"
		if _, err := tx.CTFdSource(competitionID); errors.Is(err, store.ErrNotFound) {
			change = "set"
		} else if err != nil {
			return err
		}
		if err := tx.ReplaceCTFdSource(source, s.key.Seal(input.Credential, credentialOwner(source))); err != nil {
			return err
		}
		return recordCTFdSource(tx, actor, competition, model.EventData{
			"change": change, "url": source.URL, "credential_kind": source.CredentialKind, "account": source.Account,
		})
	})
	return source, err
}

func (s *Service) DeleteCTFdSource(ctx context.Context, actor Actor, competitionID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, manageCTFd, competitionID)
		if err != nil {
			return err
		}
		source, err := ctfdSource(tx, competitionID)
		if err != nil {
			return err
		}
		if err := tx.DeleteCTFdSource(competitionID); err != nil {
			return err
		}
		return recordCTFdSource(tx, actor, competition, model.EventData{"change": "removed", "url": source.URL})
	})
}

func ctfdSource(tx *store.Tx, competitionID string) (model.CTFdSource, error) {
	source, err := tx.CTFdSource(competitionID)
	if errors.Is(err, store.ErrNotFound) {
		return model.CTFdSource{}, ErrCTFdSourceNotFound
	}
	return source, err
}

func recordCTFdSource(tx *store.Tx, actor Actor, competition model.Competition, data model.EventData) error {
	return record(tx, actor, model.Event{
		TeamID: competition.TeamID, Type: model.EventCTFdSourceChanged, CompetitionID: &competition.ID, Data: data,
	})
}

// credentialOwner binds a sealed credential to its competition, address and kind,
// so that a change of the row alone cannot send it elsewhere.
func credentialOwner(source model.CTFdSource) string {
	return source.CompetitionID + "\n" + string(source.CredentialKind) + "\n" + source.URL
}

// normalizeCTFdURL gives one spelling to an address, and keeps a path, because CTFd can be served below one.
func normalizeCTFdURL(address string) (string, error) {
	address = strings.TrimSpace(address)
	parsed, err := url.Parse(address)
	if err != nil || utf8.RuneCountInString(address) > maxCTFdURLCharacters {
		return "", ErrInvalidCTFdURL
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" || parsed.Hostname() == "" || parsed.Opaque != "" {
		return "", ErrInvalidCTFdURL
	}
	if parsed.User != nil || parsed.RawQuery != "" || parsed.ForceQuery || parsed.Fragment != "" {
		return "", ErrInvalidCTFdURL
	}
	host, port := strings.ToLower(parsed.Hostname()), parsed.Port()
	if port == map[string]string{"http": "80", "https": "443"}[parsed.Scheme] {
		port = ""
	}
	if strings.Contains(host, ":") {
		host = "[" + host + "]"
	}
	if port != "" {
		host += ":" + port
	}
	parsed.Host = host
	parsed.Path, parsed.RawPath = strings.TrimRight(parsed.Path, "/"), ""
	return parsed.String(), nil
}

// isCTFdCredential refuses what would end a header or a cookie early.
func isCTFdCredential(input model.CTFdSourceInput) bool {
	if input.CredentialKind != model.CTFdToken && input.CredentialKind != model.CTFdSession {
		return false
	}
	credential := input.Credential
	return credential != "" && len(credential) <= maxCTFdCredentialBytes && !strings.ContainsFunc(credential, func(r rune) bool {
		return r <= ' ' || r > '~' || strings.ContainsRune(`;,"\`, r)
	})
}

// cleanLine makes one line that fits of text that CTFd sent.
func cleanLine(text string, maxCharacters int) string {
	line := strings.TrimSpace(strings.Map(func(r rune) rune {
		if isControl(r) {
			return ' '
		}
		return r
	}, strings.ToValidUTF8(text, "")))
	if cut := []rune(line); len(cut) > maxCharacters {
		line = strings.TrimSpace(string(cut[:maxCharacters]))
	}
	return line
}
