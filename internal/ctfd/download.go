package ctfd

import (
	"cmp"
	"context"
	"errors"
	"io"
	"net/http"
	"net/url"
	"path"
	"strings"
	"time"

	"github.com/R1c3P0T5/reecho/internal/outbound"
)

const (
	maxDownloadRedirects = 5
	maxETagBytes         = 256
)

// ErrNotModified means that the file still has the ETag.
var ErrNotModified = errors.New("the file is not modified")

// Download is the content of a file while it arrives. Its Read fails with an *Error unless the context ended.
type Download struct {
	// ETag is empty when the response has none.
	ETag string
	// Length is what the response announces, or -1.
	Length int64

	ctx         context.Context
	cancel      context.CancelCauseFunc
	body        io.ReadCloser
	idle        *time.Timer
	idleTimeout time.Duration
}

// Download reads a file of a snapshot, from CTFd or from the object storage that CTFd redirects to.
// Only the files of CTFd get the credential. With the ETag of an earlier download, it returns ErrNotModified for the same content.
func (c *Client) Download(ctx context.Context, source Source, file File, etag string) (*Download, error) {
	origin, err := url.Parse(source.URL)
	if err != nil || file.address == nil {
		return nil, &Error{Reason: Unreachable, detail: "the address is not a URL"}
	}
	return c.download(ctx, source, origin, origin.ResolveReference(file.address), file.Name, etag)
}

// Picture reads what the text of a challenge names as a picture, which can be on any site.
// The address is as the text has it. Only the files of CTFd get the credential.
func (c *Client) Picture(ctx context.Context, source Source, address string) (*Download, error) {
	origin, err := url.Parse(source.URL)
	if err != nil {
		return nil, &Error{Reason: Unreachable, detail: "the address is not a URL"}
	}
	target, err := pictureTarget(origin, address)
	if err != nil {
		return nil, &Error{Reason: Unreachable, detail: "the address is not a URL"}
	}
	if target.Scheme != "http" && target.Scheme != "https" || target.User != nil {
		return nil, &Error{Reason: AddressNotAllowed, detail: "not a web address"}
	}
	return c.download(ctx, source, origin, target, "", "")
}

// Serves tells whether a picture address leads to the CTFd itself.
func (s Source) Serves(address string) bool {
	origin, err := url.Parse(s.URL)
	if err != nil {
		return false
	}
	target, err := pictureTarget(origin, address)
	return err == nil && sameOrigin(target, origin)
}

// pictureTarget resolves a relative address as the web app does, from the challenge page of CTFd.
func pictureTarget(origin *url.URL, address string) (*url.URL, error) {
	written, err := url.Parse(address)
	if err != nil {
		return nil, err
	}
	page := *origin
	page.Path, page.RawPath = strings.TrimSuffix(origin.Path, "/")+"/challenges", ""
	return page.ResolveReference(written), nil
}

func (c *Client) download(
	ctx context.Context, source Source, origin, target *url.URL, name, etag string,
) (download *Download, err error) {
	ctx, cancel := context.WithCancelCause(outbound.WithPrivateAddresses(ctx, source.Answered))
	idle := time.AfterFunc(c.FileIdleTimeout, func() {
		cancel(&Error{Reason: Unreachable, detail: "no response in time"})
	})
	defer func() {
		if err != nil {
			idle.Stop()
			cancel(nil)
		}
	}()

	request, err := http.NewRequestWithContext(ctx, http.MethodGet, target.String(), nil)
	if err != nil {
		return nil, &Error{Reason: Unreachable, detail: "the address is not a URL"}
	}
	// Go would unpack a compressed response, and the file would not be the one that CTFd has.
	request.Header.Set("Accept-Encoding", "identity")
	if etag != "" {
		request.Header.Set("If-None-Match", etag)
	}
	if takesCredential(request.URL, origin) {
		// CTFd reads the token only from a request that says it is JSON.
		request.Header.Set("Content-Type", "application/json")
		source.setCredential(request)
	}

	client := *c.Files
	client.CheckRedirect = func(next *http.Request, previous []*http.Request) error {
		// CTFd redirects to its own pages, such as the setup, when it does not hand out the file.
		if sameOrigin(next.URL, origin) || len(previous) >= maxDownloadRedirects {
			return http.ErrUseLastResponse
		}
		// The referrer is the address with its token.
		for _, header := range []string{"Authorization", "Cookie", "Content-Type", "Referer"} {
			next.Header.Del(header)
		}
		return nil
	}
	response, err := client.Do(request)
	if err != nil {
		return nil, requestFailure(ctx, err)
	}
	if etag != "" && response.StatusCode == http.StatusNotModified {
		_ = response.Body.Close()
		return nil, ErrNotModified
	}
	if failure := statusFailure(response); failure != nil {
		_ = response.Body.Close()
		if !sameOrigin(response.Request.URL, origin) {
			// The wait that an object storage asks for is not one for CTFd.
			failure.RetryAfter, failure.Elsewhere = 0, true
		}
		return nil, failure
	}
	if isPageInPlaceOf(name, response.Header) {
		_ = response.Body.Close()
		return nil, &Error{Reason: UnexpectedResponse, Status: response.StatusCode, detail: "a page in place of a file"}
	}
	return &Download{
		ETag: etagOf(response), Length: response.ContentLength,
		ctx: ctx, cancel: cancel, body: response.Body, idle: idle, idleTimeout: c.FileIdleTimeout,
	}, nil
}

func (d *Download) Read(p []byte) (int, error) {
	n, err := d.body.Read(p)
	if err != nil && !errors.Is(err, io.EOF) {
		return n, requestFailure(d.ctx, err)
	}
	d.idle.Reset(d.idleTimeout)
	return n, err
}

func (d *Download) Close() error {
	d.idle.Stop()
	d.cancel(nil)
	return d.body.Close()
}

// A text or a listing can name any path, and CTFd acts on a GET of some, such as /logout.
// The path must be below /files/ both as sent and with its dot segments removed, because servers differ in that.
func takesCredential(target, origin *url.URL) bool {
	files := strings.TrimSuffix(origin.Path, "/") + "/files/"
	return sameOrigin(target, origin) &&
		strings.HasPrefix(target.Path, files) && strings.HasPrefix(path.Clean(target.Path), files)
}

func sameOrigin(a, b *url.URL) bool {
	return a.Scheme == b.Scheme && strings.EqualFold(a.Hostname(), b.Hostname()) && portOf(a) == portOf(b)
}

func portOf(address *url.URL) string {
	return cmp.Or(address.Port(), map[string]string{"http": "80", "https": "443"}[address.Scheme])
}

// isPageInPlaceOf finds the login page that a proxy answers with status 200.
// CTFd and its object storage send every file as an attachment.
func isPageInPlaceOf(name string, header http.Header) bool {
	if !startsWithToken(header.Get("Content-Type"), "text/html") || startsWithToken(header.Get("Content-Disposition"), "attachment") {
		return false
	}
	switch strings.ToLower(path.Ext(name)) {
	case ".html", ".htm", ".shtml", ".xhtml":
		return false
	}
	return true
}

// startsWithToken compares a header without its parameters.
func startsWithToken(header, token string) bool {
	first, _, _ := strings.Cut(header, ";")
	return strings.EqualFold(strings.TrimSpace(first), token)
}

// etagOf leaves out a tag that is too long or could not be sent back.
func etagOf(response *http.Response) string {
	etag := response.Header.Get("ETag")
	if len(etag) > maxETagBytes || strings.ContainsFunc(etag, func(r rune) bool { return r < ' ' || r > '~' }) {
		return ""
	}
	return etag
}
