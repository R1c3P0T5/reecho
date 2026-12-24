package mcpserver

import (
	"context"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const saveFlagTool = "save_flag"

type saveFlagInput struct {
	Challenge      string         `json:"challenge" jsonschema:"The ID of the challenge"`
	Text           string         `json:"text" jsonschema:"The whole flag, with its prefix and braces"`
	BasedOn        []int64        `json:"based_on,omitempty" jsonschema:"The numbers of the findings that it builds on"`
	IdempotencyKey idempotencyKey `json:"idempotency_key,omitempty" jsonschema:"Any text that is new for each flag. Send the same key when you retry"`
}

type savedFlag struct {
	ID      string           `json:"id"`
	Status  model.FlagStatus `json:"status"`
	Created bool             `json:"created"`
	Warning string           `json:"warning,omitempty"`
}

type getFlagsInput struct {
	Challenge   string `json:"challenge" jsonschema:"The ID of the challenge"`
	FlagsBefore *int   `json:"flags_before,omitempty" jsonschema:"The count in omitted_flags, to read the flags before those of the last result. The newest when absent"`
}

type flagList struct {
	Flags        []flagWithText  `json:"flags"`
	OmittedFlags *omittedEntries `json:"omitted_flags,omitempty"`
}

type flag struct {
	ID                string           `json:"id"`
	Status            model.FlagStatus `json:"status"`
	BasedOn           []int64          `json:"based_on"`
	PremiseOverturned bool             `json:"premise_overturned"`
}

type flagWithText struct {
	flag
	Text untrustedText `json:"text"`
	authorship
	At       time.Time     `json:"at"`
	Judgment *flagJudgment `json:"judgment,omitempty"`
}

type flagJudgment struct {
	authorship
	At   time.Time      `json:"at"`
	Note *untrustedText `json:"note,omitempty"`
}

func (t tools) addFlags(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: saveFlagTool,
		Description: "Save a flag that you found, for a person to submit and judge. " +
			"It moves the challenge to review unless the challenge is solved or closed. " +
			"When the challenge has the flag already, created is false, nothing changes, and status tells whether the flag was accepted or rejected. " +
			"Never write a flag into a finding, comment, note or claim.",
		Annotations: repeatableChanges,
	}, t.saveFlag)
	addTool(t, server, mcp.Tool{
		Name: "get_flags",
		Description: "Read the latest flags of a challenge with their text and the last judgment of each. omitted_flags says how to read older ones. " +
			"Use it when you need the text, such as for a challenge that builds on this one. get_challenge lists the flags without it. " +
			"A flag with premise_overturned builds on a finding that was confirmed once and is not any more.",
		Annotations: reads,
	}, t.getFlags)
}

func (t tools) saveFlag(ctx context.Context, actor service.Actor, input saveFlagInput) (savedFlag, error) {
	draft := model.FlagWithText{Text: input.Text}
	draft.BasedOn = input.BasedOn
	saved, created, err := t.service.SaveFlag(ctx, actor.WithIdempotencyKey(string(input.IdempotencyKey)), input.Challenge, draft)
	shown := savedFlag{ID: saved.ID, Status: saved.Status, Created: created}
	if saved.Warning != nil {
		shown.Warning = string(*saved.Warning) + ": the text does not match the flag format of the competition"
	}
	return shown, err
}

func (t tools) getFlags(ctx context.Context, actor service.Actor, input getFlagsInput) (flagList, error) {
	flags, err := t.service.Flags(ctx, actor, input.Challenge)
	if input.FlagsBefore != nil {
		flags = flags[:min(max(*input.FlagsBefore, 0), len(flags))]
	}
	shown := []flagWithText{}
	for _, f := range flags {
		shown = append(shown, newFlagWithText(actor, f))
	}
	page, omitted := latestEntries(shown, maxFlagTextsBytes, readFlagsHint)
	return flagList{page, omitted}, err
}

func newFlagWithText(actor service.Actor, f model.FlagWithText) flagWithText {
	shown := flagWithText{flag: newFlag(f.Flag), Text: untrusted(f.Text), authorship: authorshipOf(actor, f.Actor), At: f.At}
	if j := f.Judgment; j != nil {
		shown.Judgment = &flagJudgment{authorship: authorshipOf(actor, j.Actor), At: j.At, Note: optionalText(j.Note)}
	}
	return shown
}

func newFlag(f model.Flag) flag {
	return flag{ID: f.ID, Status: f.Status, BasedOn: f.BasedOn, PremiseOverturned: f.PremiseOverturned}
}

func newFlags(flags []model.Flag) []flag {
	shown := []flag{}
	for _, f := range flags {
		shown = append(shown, newFlag(f))
	}
	return shown
}

// redactFlagErrors is needed because the SDK repeats an argument of a wrong type in its error.
func redactFlagErrors(next mcp.MethodHandler) mcp.MethodHandler {
	return func(ctx context.Context, method string, request mcp.Request) (mcp.Result, error) {
		result, err := next(ctx, method, request)
		call, isCall := request.(*mcp.CallToolRequest)
		if !isCall || call.Params.Name != saveFlagTool {
			return result, err
		}
		if answer, ok := result.(*mcp.CallToolResult); ok && answer.GetError() != nil {
			return refuse(saveFlagTool, invalidCall("save_flag takes challenge and text, and optionally based_on, a list of numbers, and idempotency_key, at most 200 characters")), nil
		}
		return result, err
	}
}
