// Package outbound makes the HTTP requests whose address a user chose.
package outbound

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"slices"
	"strconv"
	"strings"
	"time"
)

const (
	userAgent              = "reecho"
	connectTimeout         = 10 * time.Second
	maxResponseHeaderBytes = 64 * 1024
)

var (
	ErrAddressNotAllowed = errors.New("the address is not allowed")
	ErrTooLarge          = errors.New("the response is too large")
)

// IsPrivate of netip does not count the shared address space of RFC 6598.
var sharedNetwork = netip.MustParsePrefix("100.64.0.0/10")

// Refused, and without a method in netip.
var refusedNetworks = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"),
	netip.MustParsePrefix("192.0.0.0/24"),
	netip.MustParsePrefix("198.18.0.0/15"),
	netip.MustParsePrefix("240.0.0.0/4"),
	// These carry an IPv4 address to a translator.
	netip.MustParsePrefix("::/96"),
	netip.MustParsePrefix("64:ff9b::/96"),
	netip.MustParsePrefix("64:ff9b:1::/48"),
	netip.MustParsePrefix("2001::/32"),
	netip.MustParsePrefix("2002::/16"),
	netip.MustParsePrefix("fec0::/10"),
	// Cloud credential and metadata services that are not link-local.
	netip.MustParsePrefix("100.96.0.96/32"),         // Volcengine
	netip.MustParsePrefix("100.100.100.200/32"),     // Alibaba Cloud
	netip.MustParsePrefix("168.63.129.16/32"),       // Azure
	netip.MustParsePrefix("fd00:ec2::254/128"),      // AWS instance metadata
	netip.MustParsePrefix("fd00:ec2::23/128"),       // AWS EKS Pod Identity
	netip.MustParsePrefix("fd20:ce::254/128"),       // Google Cloud
	netip.MustParsePrefix("fd00:c1::a9fe:a9fe/128"), // Oracle Cloud
	netip.MustParsePrefix("fd00:a9fe:a9fe::1/128"),  // Akamai Cloud (Linode)
	netip.MustParsePrefix("fd00:42::42/128"),        // Scaleway
}

type Options struct {
	// AllowedNetworks are reachable although their addresses would be refused.
	AllowedNetworks []netip.Prefix
	// PermitPrivate reaches every private address. Without it, a client reaches those in AllowedNetworks
	// and those that WithPrivateAddresses names.
	PermitPrivate bool
	// Timeout covers one request with its redirects and the reading of the response.
	Timeout          time.Duration
	MaxResponseBytes int64
}

// NewClient returns a client that takes no proxy from the environment and follows redirects only to permitted addresses.
func NewClient(options Options) *http.Client {
	d := &dialer{
		allowed:       options.AllowedNetworks,
		permitPrivate: options.PermitPrivate,
		lookup: func(ctx context.Context, host string) ([]netip.Addr, error) {
			return net.DefaultResolver.LookupNetIP(ctx, "ip", host)
		},
		connect: (&net.Dialer{Timeout: connectTimeout}).DialContext,
	}
	return d.client(options)
}

type dialer struct {
	allowed       []netip.Prefix
	permitPrivate bool
	lookup        func(ctx context.Context, host string) ([]netip.Addr, error)
	connect       func(ctx context.Context, network, address string) (net.Conn, error)
}

func (d *dialer) client(options Options) *http.Client {
	transport := &http.Transport{
		DialContext:            d.dial,
		TLSHandshakeTimeout:    connectTimeout,
		ResponseHeaderTimeout:  options.Timeout,
		MaxResponseHeaderBytes: maxResponseHeaderBytes,
		IdleConnTimeout:        time.Minute,
		// A connection that another request dialed would skip the check of its private address.
		DisableKeepAlives: !options.PermitPrivate,
	}
	return &http.Client{
		Transport: bounded{transport, options.MaxResponseBytes},
		Timeout:   options.Timeout,
	}
}

// dial connects to the addresses it has checked, so a second DNS response cannot replace them.
func (d *dialer) dial(ctx context.Context, _, address string) (net.Conn, error) {
	host, portText, err := net.SplitHostPort(address)
	if err != nil {
		return nil, err
	}
	port, err := strconv.ParseUint(portText, 10, 16)
	if err != nil {
		return nil, err
	}
	addresses, err := d.resolve(ctx, host)
	if err != nil {
		return nil, err
	}

	failures := []error{}
	for _, ip := range addresses {
		target := netip.AddrPortFrom(ip, uint16(port))
		if !d.permits(ip) || !d.permitPrivate && !d.mayReachPrivate(ctx, target) {
			continue
		}
		connection, err := d.connect(ctx, "tcp", target.String())
		if err == nil {
			return connection, nil
		}
		failures = append(failures, err)
	}
	if len(failures) == 0 {
		return nil, fmt.Errorf("%s, %w", host, ErrAddressNotAllowed)
	}
	return nil, errors.Join(failures...)
}

func (d *dialer) resolve(ctx context.Context, host string) ([]netip.Addr, error) {
	if ip, err := netip.ParseAddr(host); err == nil {
		return []netip.Addr{ip}, nil
	}
	if endsInNumber(host) {
		return nil, fmt.Errorf("%s, %w", host, ErrAddressNotAllowed)
	}
	return d.lookup(ctx, host)
}

// endsInNumber finds the forms that some resolvers read as an IPv4 address, such as 2130706433, 0x7f.1 and 0177.0.0.1.
// No top-level domain is a number.
func endsInNumber(host string) bool {
	host = strings.TrimSuffix(host, ".")
	last := host[strings.LastIndexByte(host, '.')+1:]
	if _, err := strconv.ParseUint(last, 0, 64); err == nil {
		return true
	}
	return last != "" && strings.Trim(last, "0123456789") == ""
}

func (d *dialer) permits(ip netip.Addr) bool {
	// A prefix contains no address with a zone.
	ip = ip.Unmap().WithZone("")
	if contains(d.allowed, ip) {
		return true
	}
	if !ip.IsValid() || ip.IsLoopback() || ip.IsLinkLocalUnicast() || ip.IsMulticast() || ip.IsUnspecified() {
		return false
	}
	return !contains(refusedNetworks, ip)
}

// mayReachPrivate is true for every address that is not private.
func (d *dialer) mayReachPrivate(ctx context.Context, target netip.AddrPort) bool {
	ip := target.Addr().Unmap().WithZone("")
	if !ip.IsPrivate() && !sharedNetwork.Contains(ip) {
		return true
	}
	return contains(d.allowed, ip) || PrivateAddresses(ctx).Contains(target)
}

func contains(networks []netip.Prefix, ip netip.Addr) bool {
	return slices.ContainsFunc(networks, func(network netip.Prefix) bool { return network.Contains(ip) })
}

type bounded struct {
	next     http.RoundTripper
	maxBytes int64
}

func (b bounded) RoundTrip(request *http.Request) (*http.Response, error) {
	request = request.Clone(request.Context())
	request.Header.Set("User-Agent", userAgent)
	response, err := b.next.RoundTrip(request)
	if err != nil {
		return nil, err
	}
	if response.ContentLength > b.maxBytes {
		return nil, errors.Join(ErrTooLarge, response.Body.Close())
	}
	// One byte more than the limit tells a body of that size from a larger one.
	response.Body = &boundedBody{response.Body, b.maxBytes + 1}
	return response, nil
}

type boundedBody struct {
	io.ReadCloser
	remainingBytes int64
}

func (b *boundedBody) Read(p []byte) (int, error) {
	if int64(len(p)) > b.remainingBytes {
		p = p[:b.remainingBytes]
	}
	n, err := b.ReadCloser.Read(p)
	if b.remainingBytes -= int64(n); b.remainingBytes <= 0 {
		return n, ErrTooLarge
	}
	return n, err
}
