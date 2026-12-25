package mcpserver

import (
	"context"
	"slices"
	"strings"
	"testing"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/service"
)

func TestPanicLimitedToToolCall(t *testing.T) {
	clientSide, serverSide := mcp.NewInMemoryTransports()
	// Every tool panics without a service.
	if _, err := newServer(tools{actorOf: func(context.Context) service.Actor { return service.Actor{} }}).Connect(t.Context(), serverSide, nil); err != nil {
		t.Fatal(err)
	}
	session, err := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "1"}, nil).Connect(t.Context(), clientSide, nil)
	if err != nil {
		t.Fatal(err)
	}
	for range 2 {
		_, err := session.CallTool(t.Context(), &mcp.CallToolParams{Name: "list_competitions"})
		if err == nil || !strings.Contains(err.Error(), service.InternalErrorMessage) {
			t.Errorf("a tool that panicked answered %v", err)
		}
	}
	if !slices.ContainsFunc(log.Recent(), func(l log.Line) bool {
		return strings.HasPrefix(l.Message, "MCP method tools/call panicked")
	}) {
		t.Errorf("no kept line names the method: %v", log.Recent())
	}
}
