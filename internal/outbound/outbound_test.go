package outbound

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const publicAddress = "203.0.113.10"

var loopback = []netip.Prefix{netip.MustParsePrefix("127.0.0.0/8")}

func get(t *testing.T, client *http.Client, url string) (body string, err error) {
	t.Helper()
	request, err := http.NewRequestWithContext(t.Context(), http.MethodGet, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	response, err := client.Do(request)
	if err != nil {
		return "", err
	}
	defer func() { _ = response.Body.Close() }()
	content, err := io.ReadAll(response.Body)
	return string(content), err
}

func TestNonPublicAddressesAreRefused(t *testing.T) {
	names := map[string]string{
		"localhost": "::1", "rebound.example": "10.0.0.5", "metadata.example": "169.254.169.254",
	}
	d := &dialer{
		lookup: func(_ context.Context, host string) ([]netip.Addr, error) {
			address, known := names[host]
			if !known {
				t.Errorf("looked up %s", host)
				address = "127.0.0.1"
			}
			return []netip.Addr{netip.MustParseAddr(address)}, nil
		},
		connect: func(_ context.Context, _, address string) (net.Conn, error) {
			t.Errorf("connected to %s", address)
			return nil, errors.New("no network in this test")
		},
	}
	client := d.client(Options{Timeout: time.Second, MaxResponseBytes: 1})
	hosts := []string{
		"127.0.0.1", "127.8.9.1", "[::1]", "[::ffff:127.0.0.1]", "[::ffff:7f00:1]", "[::127.0.0.1]",
		"0.0.0.0", "0.1.2.3", "[::]", "[::ffff:0.0.0.0]",
		"10.0.0.1", "172.16.0.1", "192.168.1.1", "[::ffff:10.0.0.1]", "[fc00::1]", "[fd12:3456::1]",
		"169.254.169.254", "[fe80::1]", "[fe80::1%25eth0]", "[::ffff:169.254.169.254]",
		"100.64.0.1", "100.127.255.254", "[::ffff:100.64.0.1]",
		"224.0.0.1", "239.255.255.250", "[ff02::1]", "255.255.255.255",
		"[64:ff9b::7f00:1]", "[2002:7f00:1::]", "[fec0::1]",
		// getaddrinfo reads these as 127.0.0.1.
		"2130706433", "0x7f000001", "0X7F000001", "017700000001", "0177.0.0.1", "0x7f.0.0.1", "127.1", "127.0.1",
		"0x7f.1", "127.0.0.1.", "2130706433.", "00000000000000000000000000000000000000000000000000001", "1.2.3.4.5", "0",
	}
	for name := range names {
		hosts = append(hosts, name)
	}
	for _, host := range hosts {
		for _, port := range []string{"", ":8080"} {
			if _, err := get(t, client, "http://"+host+port+"/"); !errors.Is(err, ErrAddressNotAllowed) {
				t.Errorf("%s%s got %v, want a refusal", host, port, err)
			}
		}
	}
}

func TestConnectsToTheCheckedAddress(t *testing.T) {
	var lookups atomic.Int32
	var connected []string
	d := &dialer{
		lookup: func(context.Context, string) ([]netip.Addr, error) {
			if lookups.Add(1) == 1 {
				return []netip.Addr{netip.MustParseAddr(publicAddress)}, nil
			}
			return []netip.Addr{netip.MustParseAddr("127.0.0.1")}, nil
		},
		connect: func(_ context.Context, _, address string) (net.Conn, error) {
			connected = append(connected, address)
			return nil, errors.New("no network in this test")
		},
	}
	_, _ = get(t, d.client(Options{Timeout: time.Second, MaxResponseBytes: 1}), "http://rebinding.example/")
	if lookups.Load() != 1 || len(connected) != 1 || connected[0] != publicAddress+":80" {
		t.Errorf("%d lookups, connected to %v, want one lookup and its address", lookups.Load(), connected)
	}
}

func TestRedirectToNonPublicAddressIsRefused(t *testing.T) {
	var paths []string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		paths = append(paths, r.URL.Path)
		http.Redirect(w, r, "http://"+r.Context().Value(http.LocalAddrContextKey).(net.Addr).String()+"/private", http.StatusFound)
	}))
	defer server.Close()
	d := &dialer{
		lookup: func(context.Context, string) ([]netip.Addr, error) {
			return []netip.Addr{netip.MustParseAddr(publicAddress)}, nil
		},
		// The public address stands for the test server, which only listens on loopback.
		connect: func(ctx context.Context, network, address string) (net.Conn, error) {
			if address != publicAddress+":80" {
				t.Errorf("connected to %s", address)
			}
			return (&net.Dialer{}).DialContext(ctx, network, server.Listener.Addr().String())
		},
	}
	_, err := get(t, d.client(Options{Timeout: 5 * time.Second, MaxResponseBytes: 1024}), "http://public.example/start")
	if !errors.Is(err, ErrAddressNotAllowed) || len(paths) != 1 || paths[0] != "/start" {
		t.Errorf("got %v after requests to %v, want a refusal after /start", err, paths)
	}
}

func TestResponseSizeIsBounded(t *testing.T) {
	const limit = 1000
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		size := limit
		if r.URL.Path == "/larger" {
			size++
		}
		_, _ = io.WriteString(w, strings.Repeat("a", size))
	}))
	defer server.Close()
	client := NewClient(Options{AllowedNetworks: loopback, Timeout: 5 * time.Second, MaxResponseBytes: limit})

	if body, err := get(t, client, server.URL+"/"); err != nil || len(body) != limit {
		t.Errorf("a response at the limit gave %d bytes and %v", len(body), err)
	}
	if _, err := get(t, client, server.URL+"/larger"); !errors.Is(err, ErrTooLarge) {
		t.Errorf("a response over the limit got %v", err)
	}
}
