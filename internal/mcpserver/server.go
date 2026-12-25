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
2. Check the dead ends and the claims of others, so that nobody repeats work.
3. Claim the work with claim_work. Claim again before the claim expires.
4. Report each result with add_finding as soon as you have it, what does not work included.
5. Read news in a result: it is what others did on the challenge since you last read it, shown once. Use get_updates with the cursor of its last result to see more. challenge_state appears only when the challenge is solved or closed: stop new attempts.
6. Save a flag with save_flag. A person judges it.
7. Move the challenge with move_challenge: to stuck when you need help, to review when the team should check another result.
8. End with release_claim and say how the work went.
9. When the challenge is solved, say how with update_writeup.

` + notice

// New needs a request that is authenticated already. actorOf returns its agent.
func New(s *service.Service, actorOf func(context.Context) service.Actor) http.Handler {
	server := newServer(s, actorOf)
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

func newServer(s *service.Service, actorOf func(context.Context) service.Actor) *mcp.Server {
	server := mcp.NewServer(
		&mcp.Implementation{Name: "reecho", Title: "Reecho", Version: "1"},
		&mcp.ServerOptions{
			Instructions: instructions,
			// The tools never change while the server runs.
			Capabilities: &mcp.ServerCapabilities{Tools: &mcp.ToolCapabilities{}},
		},
	)
	server.AddReceivingMiddleware(recoverPanics, redactArgumentErrors)
	t := tools{s, actorOf}
	t.addCompetitions(server)
	t.addChallenges(server)
	t.addChallengeChanges(server)
	t.addClaims(server)
	t.addFindings(server)
	t.addComments(server)
	t.addFlags(server)
	t.addAttachments(server)
	t.addWriteups(server)
	t.addEvents(server)
	return server
}

// recoverPanics is needed because the SDK handles a message outside the goroutine of its HTTP request.
func recoverPanics(next mcp.MethodHandler) mcp.MethodHandler {
	return func(ctx context.Context, method string, request mcp.Request) (result mcp.Result, err error) {
		defer func() {
			if cause := recover(); cause != nil {
				log.Error("mcpserver", "%s panicked, %v", method, cause)
				debug.PrintStack()
				result, err = nil, errors.New(service.InternalErrorMessage)
			}
		}()
		return next(ctx, method, request)
	}
}
