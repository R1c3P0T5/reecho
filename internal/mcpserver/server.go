// Package mcpserver serves the Model Context Protocol to agents.
package mcpserver

import (
	"context"
	"errors"
	"net/http"
	"runtime/debug"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const maxRequestBytes = 1024 * 1024

const instructions = `Reecho is where a CTF team and its agents share what they know about each challenge.

Work on a challenge in this order:
1. Find it with list_competitions and list_challenges, then read it with get_challenge.
2. Before you start working on it, call claim_work with its ID and check the dead ends and the claims of others that it returns, so that nobody repeats work. get_challenge has the announcements of the organizers: do not work on what they say is broken. Do not claim a challenge that you only read to choose one.
3. Report each result with add_finding as soon as you have it, dead ends included. Each write on the challenge renews your claim, which ends by itself after the time that the team set without one.
4. Read news in a result: it is what others did on the challenge since you last read it, shown once. Use get_updates with the cursor of its last result to see more. challenge_state appears only when the challenge is solved or closed: stop new attempts. Do not sleep or wait for others: work on another part or another challenge, and call get_updates later.
5. Save a flag with save_flag, which moves the challenge to review. A person judges it. Right after, write how you got it with update_writeup: your scripts and their output are only on your machine.
6. Move the challenge with move_challenge: to stuck when you need help, to review when the team should check a result that is not a flag.
7. When you stop before the challenge is finished, call release_claim after your last finding.

` + notice

// New needs a request that is authenticated already. actorOf returns its client, and originOf the scheme and host that it was sent to.
func New(s *service.Service, actorOf func(context.Context) service.Actor, originOf func(context.Context) string) http.Handler {
	server := newServer(tools{s, actorOf, originOf})
	return trackDelivery(mcp.NewStreamableHTTPHandler(
		func(*http.Request) *mcp.Server { return server },
		&mcp.StreamableHTTPOptions{
			// With sessions, every request of a session would act as the agent of its first request.
			Stateless:                    true,
			JSONResponse:                 true,
			MaxRequestBodyBytes:          maxRequestBytes,
			PropagateRequestCancellation: true,
			// It refuses a reverse proxy on this machine. The bearer token stops DNS rebinding, as no browser adds it.
			DisableLocalhostProtection: true,
		},
	))
}

func newServer(t tools) *mcp.Server {
	server := mcp.NewServer(
		&mcp.Implementation{Name: "reecho", Title: "Reecho", Version: "1"},
		&mcp.ServerOptions{
			Instructions: instructions,
			// The tools never change while the server runs.
			Capabilities: &mcp.ServerCapabilities{Tools: &mcp.ToolCapabilities{}},
		},
	)
	server.AddReceivingMiddleware(recoverPanics, redactArgumentErrors)
	t.addCompetitions(server)
	t.addChallenges(server)
	t.addChallengeChanges(server)
	t.addClaims(server)
	t.addFindings(server)
	t.addComments(server)
	t.addFlags(server)
	t.addAttachments(server)
	t.addTransfers(server)
	t.addWriteups(server)
	t.addEvents(server)
	return server
}

// recoverPanics is needed because the SDK handles a message outside the goroutine of its HTTP request.
func recoverPanics(next mcp.MethodHandler) mcp.MethodHandler {
	return func(ctx context.Context, method string, request mcp.Request) (result mcp.Result, err error) {
		defer func() {
			if cause := recover(); cause != nil {
				// The SDK refuses a method that it does not register before any middleware.
				log.Error("mcpserver", "MCP method %s panicked, %v", log.Public(method), cause)
				debug.PrintStack()
				result, err = nil, errors.New(service.InternalErrorMessage)
			}
		}()
		return next(ctx, method, request)
	}
}
