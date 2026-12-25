package outbound

import (
	"context"
	"net"
	"net/netip"
	"sync"
)

// Addresses are the IP addresses and ports that a server answered from. The zero value is empty.
type Addresses struct {
	mu       sync.Mutex
	answered map[netip.AddrPort]bool
}

// Add takes the remote address of a connection. A nil Addresses keeps nothing.
func (a *Addresses) Add(remote net.Addr) {
	tcp, isTCP := remote.(*net.TCPAddr)
	if a == nil || !isTCP {
		return
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.answered == nil {
		a.answered = map[netip.AddrPort]bool{}
	}
	a.answered[normalized(tcp.AddrPort())] = true
}

func (a *Addresses) Contains(address netip.AddrPort) bool {
	if a == nil {
		return false
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.answered[normalized(address)]
}

func normalized(address netip.AddrPort) netip.AddrPort {
	return netip.AddrPortFrom(address.Addr().Unmap().WithZone(""), address.Port())
}

type addressesKey struct{}

// WithPrivateAddresses lets the requests of ctx reach these private addresses through a client without PermitPrivate.
func WithPrivateAddresses(ctx context.Context, addresses *Addresses) context.Context {
	return context.WithValue(ctx, addressesKey{}, addresses)
}

// PrivateAddresses returns what WithPrivateAddresses put into ctx, or nil.
func PrivateAddresses(ctx context.Context) *Addresses {
	addresses, _ := ctx.Value(addressesKey{}).(*Addresses)
	return addresses
}
