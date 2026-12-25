package mcpserver

import (
	"context"
	"errors"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const updateWriteupTool = "update_writeup"

type getWriteupInput struct {
	Challenge string `json:"challenge" jsonschema:"The ID of the challenge"`
	TextFrom  *int   `json:"text_from,omitempty" jsonschema:"The position in bytes that a cut text names, to read on from there. When the version differs from the last result, start again without it"`
}

type updateWriteupInput struct {
	Challenge string `json:"challenge" jsonschema:"The ID of the challenge"`
	Version   int64  `json:"version" jsonschema:"The version that you read, 0 when there is no writeup yet"`
	Text      string `json:"text" jsonschema:"Markdown. It replaces the whole writeup"`
}

type writeupVersion struct {
	Version int64 `json:"version"`
	authorship
	At time.Time `json:"at"`
}

// writeupPage has version 0 and no author before the first write.
type writeupPage struct {
	Challenge string `json:"challenge"`
	Version   int64  `json:"version"`
	*authorship
	At   *time.Time     `json:"at,omitempty"`
	Text *untrustedText `json:"text,omitempty"`
}

// writtenWriteup does not repeat what the caller has just sent.
type writtenWriteup struct {
	Version int64 `json:"version"`
}

func (t tools) addWriteups(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: "get_writeup",
		Description: "Read the writeup of a challenge, which tells how the team solved it, and its version. " +
			"A version of 0 means that there is none yet. " +
			"A long text is cut: full_text_hint says how to read on.",
		Annotations: reads,
	}, t.getWriteup)
	addTool(t, server, mcp.Tool{
		Name: updateWriteupTool,
		Description: "Write the writeup of a challenge: how it is solved, so that someone else can repeat it. " +
			"Do it when the challenge is solved. A solved or closed challenge takes it too. " +
			"text replaces the whole writeup, so read every page with get_writeup first and keep what others wrote. " +
			"Give the version that you read. When there is a newer one, nothing changes and the result shows its first page. " +
			"A writeup may hold the flag.",
		Annotations: repeatableChanges,
	}, t.updateWriteup)
}

func (t tools) getWriteup(ctx context.Context, actor service.Actor, input getWriteupInput) (writeupPage, error) {
	writeup, err := t.service.Writeup(ctx, actor, input.Challenge, 0)
	position := 0
	if input.TextFrom != nil {
		position = *input.TextFrom
	}
	return newWriteupPage(actor, input.Challenge, writeup, position), err
}

func (t tools) updateWriteup(
	ctx context.Context, actor service.Actor, input updateWriteupInput,
) (writtenWriteup, error) {
	saved, err := t.service.SaveWriteup(ctx, actor, input.Challenge, input.Version, input.Text)
	if errors.Is(err, service.ErrVersionConflict) {
		current, readErr := t.service.Writeup(ctx, actor, input.Challenge, 0)
		if readErr != nil {
			return writtenWriteup{}, readErr
		}
		return writtenWriteup{}, conflict{err, newWriteupPage(actor, input.Challenge, current, 0)}
	}
	return writtenWriteup{saved.Version}, err
}

func newWriteupPage(actor service.Actor, challengeID string, w model.Writeup, position int) writeupPage {
	page := writeupPage{
		Challenge: challengeID, Version: w.Version, At: w.At,
		Text: textFrom(w.Text, position, maxPageBytes, readWriteupHint),
	}
	if w.Actor != nil {
		page.authorship = new(authorshipOf(actor, *w.Actor))
	}
	return page
}
