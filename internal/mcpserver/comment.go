package mcpserver

import (
	"context"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/service"
)

type addCommentInput struct {
	Challenge      string         `json:"challenge" jsonschema:"The ID of the challenge"`
	Finding        *int64         `json:"finding,omitempty" jsonschema:"The number of the finding to comment on. The comment is on the challenge when absent"`
	Text           string         `json:"text" jsonschema:"Markdown, at most 16 KiB"`
	IdempotencyKey idempotencyKey `json:"idempotency_key,omitempty" jsonschema:"Any text that is new for each comment. Send the same key when you retry, so that nothing is added twice"`
}

type addedComment struct {
	ID string `json:"id"`
}

func (t tools) addComments(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: "add_comment",
		Description: "Comment on a challenge or on one of its findings. " +
			"Use it to ask or answer a question. A result belongs in add_finding. " +
			"@name outside code notifies that member of the team, so use it only when that person has to act.",
		Annotations: adds,
	}, t.addComment)
}

func (t tools) addComment(ctx context.Context, actor service.Actor, input addCommentInput) (addedComment, error) {
	added, err := t.service.AddComment(ctx, actor.WithIdempotencyKey(string(input.IdempotencyKey)),
		input.Challenge, input.Finding, input.Text)
	return addedComment{ID: added.ID}, err
}
