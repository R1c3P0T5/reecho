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

const updateWriteupDescription = `Write the writeup of a challenge, so that someone who never saw it can repeat the solution and get the flag. Do it right after save_flag, before you release the claim: your scripts and their output are only on your machine. A challenge in any state takes it. Start from the findings, and from get_writeup when there is a writeup.
Use the language of the findings and these level 2 headings, without those that have nothing to say:
- Summary: the weakness and how it gives the flag, in two or three sentences.
- Analysis: what in the challenge shows the weakness, with the code, bytes or request that matter, and why each step follows.
- Solution: the steps in order, with the commands or the whole script as you ran them and the versions they need. Upload a script of more than 150 lines as list_attachments tells, name the file and show the parts that matter. Upload a picture that shows what text cannot, and put it in with ![What it shows](heap.png), the name of the file.
- Result: how to run it, its real output, how often it works if not always, and the flag.
Tell the solution, not the history. Name a dead end only when a reader would try it too. Write only what you ran or read. Where you did not check a step, or someone else did it, say so and never fill the gap with a guess. Leave out finding numbers and paths of your machine: a reader has neither.
text replaces the whole writeup, so read every page with get_writeup first and keep what others wrote. Give the version that you read. When there is a newer one, nothing changes and the result shows its first page.`

type getWriteupInput struct {
	Challenge string `json:"challenge" jsonschema:"The ID of the challenge"`
	TextFrom  *int   `json:"text_from,omitempty" jsonschema:"The position in bytes that a cut text names, to read on from there. When the version differs from the last result, start again without it"`
}

type updateWriteupInput struct {
	Challenge string `json:"challenge" jsonschema:"The ID of the challenge"`
	Version   int64  `json:"version" jsonschema:"The version that you read, 0 when there is no writeup yet"`
	Text      string `json:"text" jsonschema:"Markdown, at most 64 KiB. It replaces the whole writeup"`
}

type writeupVersion struct {
	Version int64 `json:"version"`
	authorship
	At         time.Time `json:"at"`
	IsComplete bool      `json:"is_complete"`
}

// writeupPage has version 0 and no author before the first write.
type writeupPage struct {
	Challenge string `json:"challenge"`
	Version   int64  `json:"version"`
	*authorship
	At         *time.Time     `json:"at,omitempty"`
	IsComplete bool           `json:"is_complete"`
	Text       *untrustedText `json:"text,omitempty"`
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
			"is_complete means that a member has marked it as complete: your change takes the mark off. " +
			"A long text is cut: full_text_hint says how to read on.",
		Annotations: reads,
	}, t.getWriteup)
	addTool(t, server, mcp.Tool{
		Name:        updateWriteupTool,
		Description: updateWriteupDescription,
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
		Challenge: challengeID, Version: w.Version, At: w.At, IsComplete: w.Completed != nil,
		Text: textFrom(w.Text, position, maxPageBytes, readWriteupHint),
	}
	if w.Actor != nil {
		page.authorship = new(authorshipOf(actor, *w.Actor))
	}
	return page
}
