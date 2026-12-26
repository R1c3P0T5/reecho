// Package ctfd reads the challenges of a CTFd instance. It never submits a flag and never unlocks a hint.
package ctfd

import (
	"bytes"
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptrace"
	"net/url"
	"path"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unicode/utf8"

	"github.com/R1c3P0T5/reecho/internal/outbound"
)

const (
	maxChallenges      = 2000
	concurrentRequests = 4
	// A CTF of 200 challenges answers with about 1 MiB. The budget holds 2000 challenges of 16 KiB each.
	maxSnapshotBytes = 32 * 1024 * 1024
	// A description or the content of a hint is cut at maxTextBytes, any other text at maxLineBytes.
	maxTextBytes = 64 * 1024
	maxLineBytes = 2048
	maxHints     = 50
	maxFiles     = 100
	// Every file is a row that a sync writes in one transaction.
	maxSnapshotFiles = 5000
	// Flask names the session cookie so unless the organizer changes it.
	sessionCookie = "session"
)

type CredentialKind string

const (
	Token   CredentialKind = "token"
	Session CredentialKind = "session"
)

// Reason says why reading CTFd failed, without any text from CTFd or the credential.
type Reason string

const (
	CredentialRejected Reason = "credential_rejected" //nolint:gosec // names a failure
	Forbidden          Reason = "forbidden"
	Redirected         Reason = "redirected"
	RateLimited        Reason = "rate_limited"
	ServerError        Reason = "server_error"
	UnexpectedResponse Reason = "unexpected_response"
	TooLarge           Reason = "too_large"
	Unreachable        Reason = "unreachable"
	AddressNotAllowed  Reason = "address_not_allowed"
	// TeamRequired comes only from Account.
	TeamRequired Reason = "team_required"
)

type Error struct {
	Reason Reason
	// Status is 0 when no response arrived.
	Status int
	// RetryAfter is what a 429 or 503 asked for, or 0.
	RetryAfter time.Duration
	// overBudget is true when the whole snapshot is too large, not one response.
	overBudget bool
	// detail is one of a few fixed texts, because the text of a failed request can quote the response.
	detail string
	// Elsewhere is true for a response from another origin than CTFd, such as its object storage.
	Elsewhere bool
}

func (e *Error) Error() string {
	text := "CTFd " + string(e.Reason)
	if e.Status != 0 {
		text += fmt.Sprintf(", status %d", e.Status)
	}
	if e.detail != "" {
		text += ", " + e.detail
	}
	return text
}

// Source is a CTFd instance and the account to read it as.
type Source struct {
	// URL has no trailing slash.
	URL    string
	Kind   CredentialKind
	Secret string
	// Answered collects where CTFd answered with the account. A download reaches no other private address.
	Answered *outbound.Addresses
}

type Snapshot struct {
	Challenges []Challenge
	// Skipped counts the challenges that CTFd listed but did not show: refused, failed or not as CTFd answers.
	Skipped int
	// account is the one that read it.
	account account
}

type Challenge struct {
	// ID and the other IDs of this package are the numbers of CTFd in decimal.
	ID       string
	Name     string
	Category string
	Points   int64
	Solved   bool
	// Locked is a challenge that CTFd lists before its prerequisites are solved.
	Locked bool
	// Detail is nil for a locked or skipped challenge.
	Detail *Detail
}

// Detail is cut to the limits of this package, and has each hint ID once.
type Detail struct {
	// Author is what CTFd calls the attribution, in Markdown. Old versions of CTFd have none.
	Author      string
	Description string
	Connection  string
	Files       []File
	Hints       []Hint
}

type File struct {
	Name string
	// Path identifies the file: the token in the query of its address differs on every read.
	Path string
	// address has the token. A pointer keeps it out of a printed snapshot.
	address *url.URL
}

type Hint struct {
	ID    string
	Title string
	Cost  int64
	// Content is nil until the account unlocks the hint or the CTF ends.
	Content *string
}

// Client reads through clients of package outbound.
type Client struct {
	HTTP *http.Client
	// Files downloads the files, which are larger than the other responses.
	Files *http.Client
	// FileIdleTimeout ends a download that brings no bytes for so long.
	FileIdleTimeout time.Duration
}

// reading is one call of the client. Its budget bounds the memory of a snapshot.
type reading struct {
	*Client
	source         Source
	remainingBytes atomic.Int64
}

func (c *Client) read(source Source) *reading {
	r := &reading{Client: c, source: source}
	r.remainingBytes.Store(maxSnapshotBytes)
	return r
}

// Account returns the name of the account that the credential belongs to. It fails with TeamRequired
// when CTFd shows the account no challenge before it joins a team.
func (c *Client) Account(ctx context.Context, source Source) (name string, err error) {
	r := c.read(source)
	found, err := r.account(ctx)
	if err != nil {
		return "", err
	}
	if found.TeamID == nil {
		err = r.checkTeam(ctx)
	}
	return found.Name, err
}

// checkTeam is for an account without a team, which misses one only in team mode and unless it is an administrator.
func (r *reading) checkTeam(ctx context.Context) error {
	var ignored json.RawMessage
	// CTFd answers 404 in user mode.
	_, err := r.get(ctx, "/teams/me", &ignored)
	failure, isFailure := errors.AsType[*Error](err)
	if err != nil && !isFailure {
		return err
	}
	if err == nil || failure.Reason != Forbidden {
		return nil
	}
	// CTFd answers 403, and a redirect to the page of the team before the start.
	_, err = r.get(ctx, "/challenges", &ignored)
	if failure, ok := errors.AsType[*Error](err); ok && (failure.Reason == Forbidden || failure.Reason == Redirected) {
		failure.Reason = TeamRequired
	}
	return err
}

type account struct {
	ID     int64  `json:"id"`
	Name   string `json:"name"`
	TeamID *int64 `json:"team_id"`
}

func (r *reading) account(ctx context.Context) (account, error) {
	var found account
	var remote net.Addr
	traced := httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{
		GotConn: func(connection httptrace.GotConnInfo) { remote = connection.Conn.RemoteAddr() },
	})
	_, err := r.get(traced, "/users/me", &found)
	// Files can follow to this address, so an envelope that names no account does not count.
	if err == nil && found.ID > 0 && found.Name != "" {
		r.source.Answered.Add(remote)
	}
	// CTFd answers 403 to a session that is not logged in. It rejects a token with 401,
	// and its 403 for one is a ban or an import that runs, which can pass.
	if failure, ok := errors.AsType[*Error](err); ok && failure.Reason == Forbidden && r.source.Kind == Session {
		failure.Reason = CredentialRejected
	}
	return found, err
}

// Snapshot opens every challenge that is not locked, which CTFd records for the account.
// It asks for the account first, because CTFd can show its challenges to a credential that has ended.
func (c *Client) Snapshot(ctx context.Context, source Source) (Snapshot, error) {
	r := c.read(source)
	reader, err := r.account(ctx)
	if err != nil {
		return Snapshot{}, err
	}
	challenges, err := r.list(ctx)
	if err != nil {
		return Snapshot{}, err
	}
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)

	var details sync.WaitGroup
	var succeeded, skipped atomic.Int64
	var firstFailure atomic.Pointer[Error]
	slots := make(chan struct{}, concurrentRequests)
	for i := range challenges {
		if challenges[i].Locked {
			continue
		}
		details.Go(func() {
			slots <- struct{}{}
			defer func() { <-slots }()
			defer func() {
				if cause := recover(); cause != nil {
					cancel(fmt.Errorf("read challenge %s of CTFd panicked, %v", challenges[i].ID, cause))
				}
			}()
			detail, err := r.detail(ctx, challenges[i].ID)
			failure, _ := errors.AsType[*Error](err)
			switch {
			case err == nil:
				challenges[i].Detail = detail
				succeeded.Add(1)
			case failure != nil && failure.skipsChallenge():
				skipped.Add(1)
				if failure.Status != http.StatusForbidden && failure.Status != http.StatusNotFound {
					firstFailure.CompareAndSwap(nil, failure)
				}
			default:
				cancel(err)
			}
		})
	}
	details.Wait()
	if err := context.Cause(ctx); err != nil {
		return Snapshot{}, err
	}
	if failure := firstFailure.Load(); failure != nil && succeeded.Load() == 0 {
		return Snapshot{}, failure
	}
	files := 0
	for _, challenge := range challenges {
		if challenge.Detail != nil {
			files += len(challenge.Detail.Files)
		}
	}
	if files > maxSnapshotFiles {
		return Snapshot{}, &Error{Reason: TooLarge, overBudget: true, detail: "too many files"}
	}
	return Snapshot{Challenges: challenges, Skipped: int(skipped.Load()), account: reader}, nil
}

// skipsChallenge reports whether the failure is about one challenge and says nothing about the next.
// A gateway status, or any response that asks to wait, is about the server.
func (e *Error) skipsChallenge() bool {
	if e.RetryAfter > 0 {
		return false
	}
	switch e.Status {
	case http.StatusForbidden, http.StatusNotFound, http.StatusInternalServerError:
		return true
	}
	return e.Reason == UnexpectedResponse || e.Reason == TooLarge && !e.overBudget
}

type listedChallenge struct {
	ID       int64  `json:"id"`
	Type     string `json:"type"`
	Name     string `json:"name"`
	Value    int64  `json:"value"`
	Category string `json:"category"`
	Solved   bool   `json:"solved_by_me"`
}

func (r *reading) list(ctx context.Context) ([]Challenge, error) {
	challenges := []Challenge{}
	seen := map[int64]bool{}
	current := 1
	for page := "/challenges"; page != ""; {
		var listed []listedChallenge
		next, err := r.get(ctx, page, &listed)
		if err != nil {
			return nil, err
		}
		for _, l := range listed {
			if l.ID <= 0 {
				return nil, &Error{Reason: UnexpectedResponse, Status: http.StatusOK}
			}
			if seen[l.ID] {
				continue
			}
			seen[l.ID] = true
			challenges = append(challenges, Challenge{
				ID: strconv.FormatInt(l.ID, 10), Name: l.Name, Category: l.Category, Points: l.Value, Solved: l.Solved, Locked: l.Type == "hidden",
			})
		}
		if len(challenges) > maxChallenges {
			return nil, &Error{Reason: TooLarge, overBudget: true}
		}
		page = ""
		if next > 0 {
			// A list that names an earlier page as its next would never end.
			if next <= current {
				return nil, &Error{Reason: UnexpectedResponse, Status: http.StatusOK}
			}
			current = next
			page = "/challenges?page=" + strconv.Itoa(next)
		}
	}
	return challenges, nil
}

func (r *reading) detail(ctx context.Context, id string) (*Detail, error) {
	var shown struct {
		Type        string   `json:"type"`
		Description *string  `json:"description"`
		Connection  *string  `json:"connection_info"`
		Attribution *string  `json:"attribution"`
		Files       []string `json:"files"`
		Hints       []struct {
			ID      int64   `json:"id"`
			Title   *string `json:"title"`
			Cost    int64   `json:"cost"`
			Content *string `json:"content"`
		} `json:"hints"`
	}
	if _, err := r.get(ctx, "/challenges/"+id, &shown); err != nil {
		return nil, err
	}
	if shown.Type == "hidden" {
		return nil, &Error{Reason: Forbidden, Status: http.StatusForbidden}
	}
	detail := &Detail{Files: []File{}, Hints: []Hint{}}
	detail.Author = cut(textOrEmpty(shown.Attribution), maxLineBytes)
	detail.Description, detail.Connection = cut(textOrEmpty(shown.Description), maxTextBytes), cut(textOrEmpty(shown.Connection), maxLineBytes)
	for _, address := range shown.Files[:min(len(shown.Files), maxFiles)] {
		if location, err := url.Parse(address); err == nil && location.Path != "" && len(location.Path) <= maxLineBytes {
			detail.Files = append(detail.Files, File{Name: path.Base(location.Path), Path: location.Path, address: location})
		}
	}
	seen := map[int64]bool{}
	for _, hint := range shown.Hints {
		if seen[hint.ID] || len(detail.Hints) == maxHints {
			continue
		}
		seen[hint.ID] = true
		content := hint.Content
		if content != nil {
			content = new(cut(*content, maxTextBytes))
		}
		detail.Hints = append(detail.Hints, Hint{
			ID: strconv.FormatInt(hint.ID, 10), Title: cut(textOrEmpty(hint.Title), maxLineBytes), Cost: hint.Cost, Content: content,
		})
	}
	return detail, nil
}

func textOrEmpty(text *string) string {
	if text == nil {
		return ""
	}
	return *text
}

// parseTimestamp is nil for a text that is no time, and for a time before 1970 or after the year 9999,
// which JSON cannot hold in all cases.
func parseTimestamp(text string) *time.Time {
	at, err := time.Parse(time.RFC3339, text)
	if err != nil || at.Unix() < 0 || at.UTC().Year() > 9999 {
		return nil
	}
	return &at
}

// cut keeps whole characters.
func cut(text string, maxBytes int) string {
	text = strings.ToValidUTF8(text, "")
	if len(text) <= maxBytes {
		return text
	}
	end := maxBytes
	for !utf8.RuneStart(text[end]) {
		end--
	}
	return text[:end]
}

// get decodes the data of the response and returns the number of the next page, or 0.
func (r *reading) get(ctx context.Context, path string, data any) (nextPage int, err error) {
	source := r.source
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, source.URL+"/api/v1"+path, nil)
	if err != nil {
		return 0, &Error{Reason: Unreachable, detail: "the address is not a URL"}
	}
	// CTFd reads the token only from a request that says it is JSON.
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Accept", "application/json")
	source.setCredential(request)

	// A redirect is a failure, and its target must not get the credential.
	client := *r.HTTP
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	response, err := client.Do(request)
	if err != nil {
		return 0, requestFailure(ctx, err)
	}
	defer func() { _ = response.Body.Close() }()
	if failure := statusFailure(response); failure != nil {
		return 0, failure
	}

	body, err := io.ReadAll(response.Body)
	if err != nil {
		return 0, requestFailure(ctx, err)
	}
	if r.remainingBytes.Add(-int64(len(body))) < 0 {
		return 0, &Error{Reason: TooLarge, overBudget: true}
	}
	var envelope struct {
		Success bool            `json:"success"`
		Data    json.RawMessage `json:"data"`
		Meta    struct {
			Pagination struct {
				Next *int `json:"next"`
			} `json:"pagination"`
		} `json:"meta"`
	}
	if err := json.Unmarshal(body, &envelope); err != nil || !envelope.Success {
		return 0, &Error{Reason: UnexpectedResponse, Status: response.StatusCode}
	}
	// null decodes into anything, and would make an empty list of a broken response.
	isNull := len(envelope.Data) == 0 || bytes.Equal(envelope.Data, []byte("null"))
	if isNull || json.Unmarshal(envelope.Data, data) != nil {
		return 0, &Error{Reason: UnexpectedResponse, Status: response.StatusCode}
	}
	if envelope.Meta.Pagination.Next != nil {
		nextPage = *envelope.Meta.Pagination.Next
	}
	return nextPage, nil
}

// IsAboutServer reports whether CTFd, or the storage behind it, asks for fewer requests or does not work at all.
func (e *Error) IsAboutServer() bool {
	switch e.Status {
	case http.StatusTooManyRequests, http.StatusBadGateway, http.StatusServiceUnavailable, http.StatusGatewayTimeout:
		return true
	}
	return e.RetryAfter > 0
}

func (s Source) setCredential(request *http.Request) {
	switch s.Kind {
	case Token:
		request.Header.Set("Authorization", "Token "+s.Secret)
	case Session:
		request.Header.Set("Cookie", sessionCookie+"="+s.Secret)
	}
}

func requestFailure(ctx context.Context, err error) error {
	if ctx.Err() != nil {
		return context.Cause(ctx)
	}
	switch {
	case errors.Is(err, outbound.ErrAddressNotAllowed):
		return &Error{Reason: AddressNotAllowed}
	case errors.Is(err, outbound.ErrTooLarge):
		return &Error{Reason: TooLarge}
	}
	return &Error{Reason: Unreachable, detail: failedRequest(err)}
}

// failedRequest never returns the text of err: net/http quotes what the server sent in it.
func failedRequest(err error) string {
	if timeout, isNet := errors.AsType[net.Error](err); isNet && timeout.Timeout() {
		return "no response in time"
	}
	if _, isTLS := errors.AsType[*tls.CertificateVerificationError](err); isTLS {
		return "the certificate is not valid"
	}
	if _, isDNS := errors.AsType[*net.DNSError](err); isDNS {
		return "the name does not resolve"
	}
	if errno, ok := errors.AsType[syscall.Errno](err); ok {
		return errno.Error()
	}
	return "the request failed"
}

// statusFailure goes by the status alone, because the text of CTFd follows its language.
func statusFailure(response *http.Response) *Error {
	failure := &Error{Status: response.StatusCode}
	switch status := response.StatusCode; {
	case status == http.StatusOK:
		return nil
	case status == http.StatusUnauthorized:
		failure.Reason = CredentialRejected
	case status == http.StatusForbidden:
		failure.Reason = Forbidden
	case status/100 == 3:
		failure.Reason = Redirected
	case status == http.StatusTooManyRequests:
		failure.Reason = RateLimited
	case status/100 == 5:
		failure.Reason = ServerError
	default:
		failure.Reason = UnexpectedResponse
	}
	failure.RetryAfter = retryAfter(response.Header.Get("Retry-After"))
	return failure
}

func retryAfter(header string) time.Duration {
	if seconds, err := strconv.Atoi(header); err == nil && seconds > 0 {
		return time.Duration(seconds) * time.Second
	}
	if at, err := http.ParseTime(header); err == nil {
		return max(0, time.Until(at))
	}
	return 0
}
