package mcpserver

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"reflect"
	"slices"
	"strings"

	"github.com/google/jsonschema-go/jsonschema"
	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

var (
	reads = &mcp.ToolAnnotations{ReadOnlyHint: true, OpenWorldHint: new(false)}
	adds  = &mcp.ToolAnnotations{DestructiveHint: new(false), OpenWorldHint: new(false)}
	// By the specification, a tool that does more than add is destructive.
	changes           = &mcp.ToolAnnotations{DestructiveHint: new(true), OpenWorldHint: new(false)}
	repeatableChanges = &mcp.ToolAnnotations{DestructiveHint: new(true), IdempotentHint: true, OpenWorldHint: new(false)}
)

// idempotencyKey is part of the input of each write that a retry would repeat.
type idempotencyKey string

var inputSchemas = map[reflect.Type]*jsonschema.Schema{
	reflect.TypeFor[idempotencyKey]():       {Type: "string", MaxLength: new(200)},
	reflect.TypeFor[claimedFinding]():       {Types: []string{"integer", "null"}},
	reflect.TypeFor[workState]():            {Type: "string", Enum: []any{"open", "doing", "stuck", "review"}},
	reflect.TypeFor[model.FindingStatus]():  {Type: "string", Enum: []any{"open", "confirmed", "closed"}},
	reflect.TypeFor[model.CloseReason]():    {Type: "string", Enum: []any{"dead_end", "invalid", "duplicate"}},
	reflect.TypeFor[model.ChallengeState](): {Type: "string", Enum: []any{"open", "doing", "stuck", "review", "solved", "closed"}},
}

// clientMessages replaces the messages that speak to a person.
var clientMessages = map[error]string{
	service.ErrUnauthenticated:        "the token of this agent does not work any more",
	service.ErrPasswordChangeRequired: "the owner of this agent must change their password first",
	service.ErrForbidden:              "this agent may not do that",
}

type tools struct {
	service  *service.Service
	actorOf  func(context.Context) service.Actor
	originOf func(context.Context) string
}

// invalidCall is a call that no operation of the service matches.
type invalidCall string

func (m invalidCall) Error() string { return string(m) }

// explained tells an agent more about an error than the service can.
type explained struct {
	error
	message string
}

func (e explained) Unwrap() error { return e.error }

// conflict is a write that is based on old content. The result shows the current content.
type conflict struct {
	error
	current any
}

func (c conflict) Unwrap() error { return c.error }

// toolResult is what every tool returns. A model must read the notice first.
type toolResult struct {
	Notice string `json:"notice,omitempty"`
	challengeNews
	Result any `json:"result"`
}

// addTool sends results only as text. Structured content would repeat them, and every client reads text.
func addTool[In, Out any](
	t tools, server *mcp.Server, tool mcp.Tool, handle func(context.Context, service.Actor, In) (Out, error),
) {
	schema, err := jsonschema.For[In](&jsonschema.ForOptions{TypeSchemas: inputSchemas})
	if err != nil {
		panic(err)
	}
	acceptNull(schema)
	tool.InputSchema = schema
	kind := objectKind(schema)
	mcp.AddTool(server, &tool, func(
		ctx context.Context, _ *mcp.CallToolRequest, input In,
	) (*mcp.CallToolResult, any, error) {
		actor := t.actorOf(ctx)
		result, err := handle(ctx, actor, input)
		if err != nil {
			return refuse(tool.Name, explain(err, actor, kind)), nil, nil
		}
		news, received := t.newsFor(ctx, actor, input, result)
		text, err := encodeResult(toolResult{challengeNews: news, Result: result})
		if err != nil {
			return nil, nil, err
		}
		onDelivery(ctx, func() {
			for _, r := range received {
				t.service.EventsReceived(actor, r.challenge, r.since, r.until)
			}
		})
		return &mcp.CallToolResult{Content: []mcp.Content{text}}, nil, nil
	})
}

// acceptNull lets null stand for an absent argument, because models send it.
func acceptNull(input *jsonschema.Schema) {
	for name, property := range input.Properties {
		if slices.Contains(input.Required, name) {
			continue
		}
		if property.Type != "" {
			property.Types, property.Type = []string{property.Type, "null"}, ""
		}
		if property.Enum != nil {
			property.Enum = append(property.Enum, nil)
		}
	}
}

// objectKind is what the tool works on, which its argument with the ID names.
func objectKind(input *jsonschema.Schema) string {
	for _, kind := range []string{"challenge", "competition", "claim", "attachment"} {
		if input.Properties[kind] != nil {
			return kind
		}
	}
	return "object"
}

// explain gives a missing object and one that the agent does not reach the same message.
func explain(err error, actor service.Actor, kind string) error {
	switch {
	case errors.Is(err, service.ErrNotFound):
		return explained{err, "this agent reaches no " + kind + " with this ID"}
	case errors.Is(err, service.ErrForbidden) && actor.ReadOnly():
		return explained{err, "this agent has a read-only token"}
	}
	return err
}

// refuse keeps the text of an unknown error out of the result, because it can hold private data.
func refuse(tool string, err error) *mcp.CallToolResult {
	message := service.InternalErrorMessage
	if refusal, ok := service.RefusalOf(err); ok {
		message = refusal.Code + ": " + messageForClient(err, refusal)
	} else if wrong, ok := errors.AsType[invalidCall](err); ok {
		message = wrong.Error()
	} else if !errors.Is(err, context.Canceled) {
		log.Error("mcpserver", "%s failed, %v", log.Public(tool), err)
	}
	result := &mcp.CallToolResult{IsError: true, Content: []mcp.Content{&mcp.TextContent{Text: message}}}
	if stale, ok := errors.AsType[conflict](err); ok {
		if text, err := encodeResult(toolResult{Result: stale.current}); err == nil {
			result.Content = append(result.Content, text)
		}
	}
	return result
}

func messageForClient(err error, refusal service.Refusal) string {
	if known, ok := errors.AsType[explained](err); ok {
		return known.message
	}
	for known, message := range clientMessages {
		if errors.Is(err, known) {
			return message
		}
	}
	return refusal.Message
}

// encodeResult adds the notice to a result that holds untrusted text.
func encodeResult(result toolResult) (*mcp.TextContent, error) {
	text, err := encode(result)
	// Only the key of untrustedText reads so: quotes inside a string are escaped.
	if err != nil || !strings.Contains(text.Text, `"untrusted":`) {
		return text, err
	}
	result.Notice = notice
	return encode(result)
}

// encode keeps <, > and &, which the SDK would escape and exploit code is full of.
func encode(value any) (*mcp.TextContent, error) {
	var text bytes.Buffer
	encoder := json.NewEncoder(&text)
	encoder.SetEscapeHTML(false)
	err := encoder.Encode(value)
	return &mcp.TextContent{Text: text.String()}, err
}
