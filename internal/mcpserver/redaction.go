package mcpserver

import (
	"context"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// secretArguments tells what each tool takes whose arguments can hold a flag.
var secretArguments = map[string]string{
	saveFlagTool:      "save_flag takes challenge and text, and optionally based_on, a list of numbers, and idempotency_key, at most 200 characters",
	updateWriteupTool: "update_writeup takes challenge, text, and version, a number",
}

// redactArgumentErrors is needed because the SDK repeats an argument of a wrong type in its error.
func redactArgumentErrors(next mcp.MethodHandler) mcp.MethodHandler {
	return func(ctx context.Context, method string, request mcp.Request) (mcp.Result, error) {
		result, err := next(ctx, method, request)
		call, isCall := request.(*mcp.CallToolRequest)
		if !isCall || secretArguments[call.Params.Name] == "" {
			return result, err
		}
		if answer, ok := result.(*mcp.CallToolResult); ok && answer.GetError() != nil {
			return refuse(call.Params.Name, invalidCall(secretArguments[call.Params.Name])), nil
		}
		return result, err
	}
}
