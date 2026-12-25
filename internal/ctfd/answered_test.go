package ctfd

import (
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/outbound"
)

type roundTripper func(*http.Request) (*http.Response, error)

func (f roundTripper) RoundTrip(request *http.Request) (*http.Response, error) { return f(request) }

// Without the address of the reads, or without handing it on, a private CTFd would lose its files.
func TestDownloadGetsAddressThatAnsweredReads(t *testing.T) {
	server := ctfdtest.NewServer(fixtures()...)
	defer server.Close()
	source := tokenSource(server)
	source.Answered = &outbound.Addresses{}
	client := newClient()
	if _, err := client.Account(t.Context(), source); err != nil {
		t.Fatal(err)
	}
	address, err := url.Parse(server.URL)
	if err != nil {
		t.Fatal(err)
	}
	var given *outbound.Addresses
	client.Files = &http.Client{Transport: roundTripper(func(request *http.Request) (*http.Response, error) {
		given = outbound.PrivateAddresses(request.Context())
		return &http.Response{StatusCode: http.StatusNotModified, Body: http.NoBody, Request: request}, nil
	})}
	for name, download := range map[string]func(){
		"file":    func() { _, _ = client.Download(t.Context(), source, File{address: &url.URL{Path: "/files/a"}}, "tag") },
		"picture": func() { _, _ = client.Picture(t.Context(), source, "/files/a.png") },
	} {
		given = nil
		download()
		if !given.Contains(netip.MustParseAddrPort(address.Host)) {
			t.Errorf("the %s may not come from %s, where CTFd answered", name, address.Host)
		}
	}
}

// Any server that wraps an empty object in the envelope of CTFd would open its address for files.
func TestEnvelopeWithoutAccountOpensNoAddress(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, `{"success":true,"data":{}}`)
	}))
	defer server.Close()
	source := Source{URL: server.URL, Kind: Token, Answered: &outbound.Addresses{}}
	_, _ = newClient().Account(t.Context(), source)
	if source.Answered.Contains(netip.MustParseAddrPort(server.Listener.Addr().String())) {
		t.Error("an address without an account is open for files")
	}
}
