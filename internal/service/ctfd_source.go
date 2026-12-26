package service

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"net/url"
	"regexp"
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
	defaultSyncMinutes       = 5
	maxSyncMinutes           = 60
	failuresOfFailingSync    = 3
)

var (
	ErrInvalidCTFdURL = fmt.Errorf(
		"the CTFd address must be an http or https URL of at most %d characters, without a user",
		maxCTFdURLCharacters)
	ErrInvalidCTFdCredential = fmt.Errorf(
		"the credential must be an access token or the value of the session cookie: at most %d visible ASCII characters, "+
			`none of them ; , " or \`, maxCTFdCredentialBytes)
	ErrCTFdSourceNotFound  = errors.New("the competition has no CTFd connection")
	ErrInvalidSyncInterval = fmt.Errorf("the sync interval must be from 1 to %d minutes", maxSyncMinutes)
)

// CTFdError is why CTFd did not accept a connection. Its text holds nothing that CTFd sent.
type CTFdError struct {
	Reason ctfd.Reason
	// Address is the cleaned address that was tried, without a user, query or fragment.
	Address string
}

func (e *CTFdError) Error() string {
	if e.Reason == ctfd.UnexpectedResponse {
		return e.Address + " does not respond as CTFd does"
	}
	return ctfdFailures[e.Reason]
}

var ctfdFailures = map[ctfd.Reason]string{
	ctfd.CredentialRejected: "CTFd, or a proxy in front of it, rejected the credential",
	ctfd.Forbidden:          "CTFd does not let this account read",
	ctfd.Redirected:         "the address redirects: CTFd is not set up there, or the account has no team",
	ctfd.RateLimited:        "CTFd limits the requests of the server, try again later",
	ctfd.ServerError:        "CTFd reported a server error",
	ctfd.TooLarge:           "the response of CTFd is too large",
	ctfd.Unreachable:        "the server cannot reach the address",
	ctfd.TeamRequired:       "the account has no team, and this CTFd shows its challenges only to teams",
	ctfd.AddressNotAllowed:  "the server does not connect to this address unless its administrator allows the network",
}

func (s *Service) CTFdSource(
	ctx context.Context, actor Actor, competitionID string,
) (source model.PlatformConnection, err error) {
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
) (overview model.PlatformOverview, err error) {
	overview.ServerKeyMissing = s.key == nil
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeCompetition(tx, actor, viewCTFd, competitionID); err != nil {
			return err
		}
		challenges, err := tx.Challenges(competitionID)
		if err != nil {
			return err
		}
		overview.NameConflicts = nameConflicts(challenges)
		solves, err := tx.CTFdSolves(competitionID)
		if err != nil {
			return err
		}
		overview.Accounts = ctfdAccounts(solves)
		source, err := ctfdSource(tx, competitionID)
		if errors.Is(err, ErrCTFdSourceNotFound) {
			return nil
		}
		overview.Connection = &source
		return err
	})
	return overview, err
}

// SetCTFdSource reads the account from CTFd first, and stores nothing unless CTFd accepts the credential.
// The challenges and announcements that came from another address become those of the team.
func (s *Service) SetCTFdSource(
	ctx context.Context, actor Actor, competitionID string, input model.CTFdSourceInput,
) (source model.PlatformConnection, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		_, err := authorizeCompetition(tx, actor, manageCTFd, competitionID)
		return err
	})
	if err != nil {
		return model.PlatformConnection{}, err
	}
	if input.URL, err = normalizeCTFdURL(input.URL); err != nil {
		return model.PlatformConnection{}, err
	}
	if !isCTFdCredential(input) {
		return model.PlatformConnection{}, ErrInvalidCTFdCredential
	}
	input.IntervalMinutes = cmp.Or(input.IntervalMinutes, defaultSyncMinutes)
	if input.IntervalMinutes < 1 || input.IntervalMinutes > maxSyncMinutes {
		return model.PlatformConnection{}, ErrInvalidSyncInterval
	}
	if s.key == nil {
		return model.PlatformConnection{}, ErrServerKeyMissing
	}
	var account string
	err = s.whileRunning(ctx, func(ctx context.Context) error {
		account, err = s.ctfd.Account(ctx, ctfd.Source{
			URL: input.URL, Kind: ctfd.CredentialKind(input.CredentialKind), Secret: input.Credential,
		})
		return err
	})
	if failure, ok := errors.AsType[*ctfd.Error](err); ok {
		return model.PlatformConnection{}, &CTFdError{failure.Reason, input.URL}
	}
	if err != nil {
		return model.PlatformConnection{}, err
	}

	source = model.PlatformConnection{
		CompetitionID: competitionID, Kind: model.PlatformCTFd, URL: input.URL, CredentialKind: input.CredentialKind,
		Account: cleanLine(account, maxCTFdAccountCharacters), IntervalMinutes: input.IntervalMinutes,
		NextSyncAt: new(s.store.Now()),
	}
	return s.saveCTFdSource(ctx, actor, source, input.Credential)
}

func (s *Service) saveCTFdSource(
	ctx context.Context, actor Actor, source model.PlatformConnection, credential string,
) (saved model.PlatformConnection, err error) {
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, manageCTFd, source.CompetitionID)
		if err != nil {
			return err
		}
		change := "replaced"
		current, err := tx.CTFdSource(source.CompetitionID)
		if errors.Is(err, store.ErrNotFound) {
			change = "set"
		} else if err != nil {
			return err
		}
		if change == "replaced" && !sameCTFd(current.URL, source.URL) {
			if err := releaseFromCTFd(tx, actor, competition, current.URL); err != nil {
				return err
			}
		}
		if change == "replaced" && sameCTFd(current.URL, source.URL) {
			source.AnnouncementsReadAt = current.AnnouncementsReadAt
		}
		// Another account can be of another team.
		if change == "replaced" && current.Account != source.Account {
			if err := tx.DeleteCTFdSolves(source.CompetitionID); err != nil {
				return err
			}
		}
		if err := tx.ReplaceCTFdSource(source, s.key.Seal(credential, credentialOwner(source))); err != nil {
			return err
		}
		if err := tx.ReclaimAnnouncements(source.CompetitionID, source.URL); err != nil {
			return err
		}
		err = recordCTFdSource(tx, actor, competition, model.EventData{
			"change": change, "kind": source.Kind, "url": source.URL, "credential_kind": source.CredentialKind, "account": source.Account,
			"interval_minutes": source.IntervalMinutes,
		})
		if err != nil {
			return err
		}
		saved, err = tx.CTFdSource(source.CompetitionID)
		return err
	})
	return saved, err
}

// DeleteCTFdSource keeps the challenges and announcements that CTFd managed, as those of the team.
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
		if err := releaseFromCTFd(tx, actor, competition, source.URL); err != nil {
			return err
		}
		if err := tx.DeleteCTFdSource(competitionID); err != nil {
			return err
		}
		return recordCTFdSource(tx, actor, competition, model.EventData{"change": "removed", "kind": source.Kind, "url": source.URL})
	})
}

// releaseFromCTFd hands the challenges and announcements that CTFd managed to the team. A locked challenge without content
// that no user has changed would come back as a second "???".
func releaseFromCTFd(tx *store.Tx, actor Actor, competition model.Competition, from string) error {
	challenges, err := tx.ChallengesWithoutFindings(competition.ID)
	if err != nil {
		return err
	}
	for _, challenge := range challenges {
		if !challenge.Locked {
			continue
		}
		// CTFd can lock a challenge again that a sync has read.
		isBlank, err := isBlankChallenge(tx, challenge)
		if err != nil {
			return err
		}
		if !isBlank {
			continue
		}
		if err := tx.DeleteChallenge(challenge.ID); err != nil {
			return err
		}
		if err := recordDeletedChallenge(tx, actor, challenge); err != nil {
			return err
		}
	}
	// Another CTFd gives its account IDs to other users.
	if err := tx.DeleteCTFdSolves(competition.ID); err != nil {
		return err
	}
	if err := tx.DeleteCTFdAccountMembers(competition.ID); err != nil {
		return err
	}
	if err := tx.ReleaseAnnouncements(competition.ID); err != nil {
		return err
	}
	return tx.UnlinkCTFdChallenges(competition.ID, from)
}

// isBlankChallenge reports whether the challenge has neither content nor a change by a user.
func isBlankChallenge(tx *store.Tx, challenge model.Challenge) (bool, error) {
	if challenge.Author != "" || challenge.Description != "" || challenge.Connection != "" || len(challenge.Hints) > 0 {
		return false, nil
	}
	files, err := tx.Attachments(challenge.ID)
	if err != nil || len(files) > 0 {
		return false, err
	}
	changedByUser, err := tx.HasEventsOfUsers(challenge.ID)
	return err == nil && !changedByUser, err
}

// sameCTFd takes two normalized addresses. One host over http and over https is one CTFd.
func sameCTFd(a, b string) bool {
	_, a, _ = strings.Cut(a, "://")
	_, b, _ = strings.Cut(b, "://")
	return a == b
}

// isFailingSync tells whether the syncs of a connection fail for long enough that someone should act.
func isFailingSync(c store.CTFdHealth) bool {
	// A CTFd that has not opened yet forbids its challenges.
	notOpen := c.Reason == model.CTFdFailureReason(ctfd.Forbidden) && c.NeverSynced
	return c.Reason != "" && !c.Ended && !notOpen && (c.Failures >= failuresOfFailingSync || c.Waits)
}

func ctfdSource(tx *store.Tx, competitionID string) (model.PlatformConnection, error) {
	source, err := tx.CTFdSource(competitionID)
	if errors.Is(err, store.ErrNotFound) {
		return model.PlatformConnection{}, ErrCTFdSourceNotFound
	}
	return source, err
}

func recordCTFdSource(tx *store.Tx, actor Actor, competition model.Competition, data model.EventData) error {
	return record(tx, actor, model.Event{
		TeamID: competition.TeamID, Type: model.EventPlatformConnectionChanged, CompetitionID: &competition.ID, Data: data,
	})
}

// credentialOwner binds a sealed credential to its competition, address and kind,
// so that a change of the row alone cannot send it elsewhere.
func credentialOwner(source model.PlatformConnection) string {
	return source.CompetitionID + "\n" + string(source.CredentialKind) + "\n" + source.URL
}

var (
	urlScheme = regexp.MustCompile(`^[a-zA-Z][a-zA-Z0-9+.-]*://`)
	// The pages of CTFd that a person can copy the address of. Its admin pages are all below /admin.
	ctfdPage = regexp.MustCompile(`/(admin(/.*)?|challenges|scoreboard|notifications|login|register|confirm|reset_password|` +
		`setup|settings|profile|user|team|users(/(\d+))?|teams(/(\d+|invite|join|new))?)$`)
)

// normalizeCTFdURL gives one spelling to the address of CTFd, from the address of it or of one of its pages.
// It keeps the rest of a path, because CTFd can be served below one.
func normalizeCTFdURL(address string) (string, error) {
	address = strings.TrimSpace(address)
	if !urlScheme.MatchString(address) {
		address = "https://" + address
	}
	parsed, err := url.Parse(address)
	if err != nil {
		return "", ErrInvalidCTFdURL
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" || parsed.Hostname() == "" || parsed.Opaque != "" {
		return "", ErrInvalidCTFdURL
	}
	if parsed.User != nil {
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
	parsed.Path, parsed.RawPath = ctfdPage.ReplaceAllString(strings.TrimRight(parsed.Path, "/"), ""), ""
	parsed.RawQuery, parsed.ForceQuery, parsed.Fragment, parsed.RawFragment = "", false, "", ""
	cleaned := parsed.String()
	if utf8.RuneCountInString(cleaned) > maxCTFdURLCharacters {
		return "", ErrInvalidCTFdURL
	}
	return cleaned, nil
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
