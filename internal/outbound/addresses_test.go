package outbound

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"slices"
	"testing"
	"time"
)

const ctfdAddress = "10.0.0.5:80"

// limitedClient is a file client whose names resolve to the given addresses. Every connection ends at one test
// server, which redirects the path /moved to the target in the query.
func limitedClient(t *testing.T, allowed []netip.Prefix, names map[string][]string) (*http.Client, *[]string) {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/moved" {
			http.Redirect(w, r, r.URL.Query().Get("to"), http.StatusFound)
		}
	}))
	t.Cleanup(server.Close)
	var dialed []string
	d := &dialer{
		allowed: allowed,
		lookup: func(_ context.Context, host string) (addresses []netip.Addr, err error) {
			for _, address := range names[host] {
				addresses = append(addresses, netip.MustParseAddr(address))
			}
			return addresses, nil
		},
		connect: func(ctx context.Context, network, address string) (net.Conn, error) {
			dialed = append(dialed, address)
			return (&net.Dialer{}).DialContext(ctx, network, server.Listener.Addr().String())
		},
	}
	return d.client(Options{Timeout: 5 * time.Second, MaxResponseBytes: 1024}), &dialed
}

func answeredAt(address string) context.Context {
	answered := &Addresses{}
	answered.Add(net.TCPAddrFromAddrPort(netip.MustParseAddrPort(address)))
	return WithPrivateAddresses(context.Background(), answered)
}

func fetch(ctx context.Context, client *http.Client, url string) error {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	response, err := client.Do(request)
	if err != nil {
		return err
	}
	return response.Body.Close()
}

func TestFileOnOtherPrivateAddressIsRefused(t *testing.T) {
	client, dialed := limitedClient(t, nil, nil)
	for _, url := range []string{
		"http://10.0.0.6/", "http://10.0.0.5:8080/", "http://172.16.0.1/", "http://192.168.0.1/",
		"http://100.64.0.1/", "http://[fd00::1]/", "http://[::ffff:10.0.0.6]/",
	} {
		if err := fetch(answeredAt(ctfdAddress), client, url); !errors.Is(err, ErrAddressNotAllowed) {
			t.Errorf("%s got %v, want a refusal", url, err)
		}
	}
	if err := fetch(context.Background(), client, "http://10.0.0.5/"); !errors.Is(err, ErrAddressNotAllowed) {
		t.Errorf("without an answer of CTFd got %v, want a refusal", err)
	}
	if len(*dialed) != 0 {
		t.Errorf("dialed %v", *dialed)
	}
}

func TestRedirectOfFileToOtherPrivateAddressIsRefused(t *testing.T) {
	client, dialed := limitedClient(t, nil, nil)
	err := fetch(answeredAt(ctfdAddress), client, "http://10.0.0.5/moved?to=http://10.0.0.6/")
	if !errors.Is(err, ErrAddressNotAllowed) || !slices.Equal(*dialed, []string{ctfdAddress}) {
		t.Errorf("got %v after dialing %v, want a refusal after CTFd", err, *dialed)
	}
}

// The name pointed to a public fake CTFd for the reads and points to an internal host for the file.
func TestRebindingOfCTFdNameIsRefused(t *testing.T) {
	client, dialed := limitedClient(t, nil, map[string][]string{"ctfd.example": {"10.0.0.6"}})
	err := fetch(answeredAt(publicAddress+":80"), client, "http://ctfd.example/files/a")
	if !errors.Is(err, ErrAddressNotAllowed) || len(*dialed) != 0 {
		t.Errorf("got %v after dialing %v, want a refusal", err, *dialed)
	}
}

// A CTFd in a private network would lose its files, also one whose name has a second address that did not answer.
func TestFileAtPrivateCTFdIsReached(t *testing.T) {
	client, dialed := limitedClient(t, nil, map[string][]string{"ctfd.example": {"10.0.0.6", "10.0.0.5"}})
	if err := fetch(answeredAt(ctfdAddress), client, "http://ctfd.example/files/a"); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(*dialed, []string{ctfdAddress}) {
		t.Errorf("dialed %v, want only where CTFd answered", *dialed)
	}
}

func TestAllowedNetworkHoldsFiles(t *testing.T) {
	client, _ := limitedClient(t, []netip.Prefix{netip.MustParsePrefix("10.0.0.6/32")}, nil)
	if err := fetch(context.Background(), client, "http://10.0.0.6/"); err != nil {
		t.Errorf("an object storage in an allowed network got %v", err)
	}
}

// A kept connection would serve a later sync without the check of its private address.
func TestKeptConnectionDoesNotCarryLimit(t *testing.T) {
	client, _ := limitedClient(t, nil, nil)
	if err := fetch(answeredAt(ctfdAddress), client, "http://10.0.0.5/"); err != nil {
		t.Fatal(err)
	}
	if err := fetch(context.Background(), client, "http://10.0.0.5/"); !errors.Is(err, ErrAddressNotAllowed) {
		t.Errorf("got %v, want a refusal", err)
	}
}
