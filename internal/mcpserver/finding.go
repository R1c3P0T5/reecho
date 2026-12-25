package mcpserver

import (
	"context"
	"errors"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type getFindingInput struct {
	Challenge      string `json:"challenge" jsonschema:"The ID of the challenge"`
	Finding        int64  `json:"finding" jsonschema:"The number of the finding"`
	CommentsBefore *int   `json:"comments_before,omitempty" jsonschema:"The count in omitted_comments, to read the comments before those of the last result, without the body and the verdicts. The newest comments when absent"`
}

type finding struct {
	Number      int64               `json:"number"`
	Status      model.FindingStatus `json:"status"`
	CloseReason string              `json:"close_reason,omitempty"`
	DuplicateOf *int64              `json:"duplicate_of,omitempty"`
	VerdictNote *untrustedText      `json:"verdict_note,omitempty"`
	Title       *untrustedText      `json:"title,omitempty"`
	Body        *untrustedText      `json:"body,omitempty"`
	BasedOn     []int64             `json:"based_on"`
	authorship
	At           time.Time `json:"at"`
	Version      int64     `json:"version"`
	BeforeUpdate bool      `json:"before_update"`
	// ChallengeVersion is absent unless before_update, which is when an agent compares versions.
	ChallengeVersion int64 `json:"challenge_version,omitempty"`
	Overturned       bool  `json:"overturned"`
	CommentCount     int   `json:"comment_count"`
}

type verdict struct {
	Version     int64               `json:"version"`
	Status      model.FindingStatus `json:"status"`
	CloseReason string              `json:"close_reason,omitempty"`
	Note        *untrustedText      `json:"note,omitempty"`
	authorship
	At       time.Time  `json:"at"`
	UndoneAt *time.Time `json:"undone_at,omitempty"`
}

type findingWithDiscussion struct {
	finding
	Verdicts        []verdict       `json:"verdicts,omitzero"`
	Comments        []comment       `json:"comments"`
	OmittedComments *omittedEntries `json:"omitted_comments,omitempty"`
}

type addFindingInput struct {
	Challenge      string         `json:"challenge" jsonschema:"The ID of the challenge"`
	Title          string         `json:"title" jsonschema:"One line that says what you found, at most 200 characters"`
	Body           string         `json:"body,omitempty" jsonschema:"Markdown with what a teammate needs to repeat it: commands, offsets, output, at most 64 KiB"`
	BasedOn        []int64        `json:"based_on,omitempty" jsonschema:"The numbers of the findings that it builds on, at most 20"`
	IdempotencyKey idempotencyKey `json:"idempotency_key,omitempty" jsonschema:"Any text that is new for each finding. Send the same key when you retry, so that nothing is added twice"`
}

type updateFindingInput struct {
	Challenge      string               `json:"challenge" jsonschema:"The ID of the challenge"`
	Finding        int64                `json:"finding" jsonschema:"The number of the finding"`
	Version        int64                `json:"version" jsonschema:"The version that you read"`
	Status         *model.FindingStatus `json:"status,omitempty" jsonschema:"The new status, to judge the finding"`
	CloseReason    *model.CloseReason   `json:"close_reason,omitempty" jsonschema:"Only to close: dead_end when it was tried and does not work, invalid when it is wrong, duplicate when another finding says the same"`
	DuplicateOf    *int64               `json:"duplicate_of,omitempty" jsonschema:"The number of the original finding, only for a duplicate"`
	Note           string               `json:"note,omitempty" jsonschema:"One line that says why, at most 500 characters, required to judge"`
	Title          *string              `json:"title,omitempty" jsonschema:"The new title, at most 200 characters, to edit the finding"`
	Body           *string              `json:"body,omitempty" jsonschema:"The new body, at most 64 KiB, to edit the finding"`
	BasedOn        []int64              `json:"based_on,omitempty" jsonschema:"The new list, at most 20 numbers, to edit the finding. An empty list clears it"`
	IdempotencyKey idempotencyKey       `json:"idempotency_key,omitempty" jsonschema:"Only to judge: any text that is new for each verdict. Send the same key when you retry. An edit does not need it, because the version stops a repeated one"`
}

type undoVerdictInput struct {
	Challenge string `json:"challenge" jsonschema:"The ID of the challenge"`
	Finding   int64  `json:"finding" jsonschema:"The number of the finding"`
	Version   int64  `json:"version" jsonschema:"The version that update_finding returned for the verdict"`
}

// writtenFinding does not repeat what the caller has just sent.
type writtenFinding struct {
	Number  int64               `json:"number"`
	Status  model.FindingStatus `json:"status"`
	Version int64               `json:"version"`
}

func (t tools) addFindings(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: "get_finding",
		Description: "Read a finding whole, with its verdicts and its latest comments. omitted_comments says how to read older ones. " +
			"Use it when get_challenge cut the body or shows comments on the finding, and before you judge the finding. " +
			"It is the only tool that shows the text of a finding closed as invalid or duplicate: " +
			"read one to judge or reopen it, and do not build on it. " +
			"A verdict with undone_at was undone and does not count.",
		Annotations: reads,
	}, t.getFinding)
	addTool(t, server, mcp.Tool{
		Name: "add_finding",
		Description: "Tell the team what you learned about a challenge. Use it for each result as soon as you have it, " +
			"and one finding for each result. Do not add one that is there already: when you reproduced it and it is open, confirm it with update_finding. " +
			"When something does not work, add it and close it as dead_end with update_finding. " +
			"When you have no claim on the challenge, this makes one.",
		Annotations: adds,
	}, t.addFinding)
	addTool(t, server, mcp.Tool{
		Name: "update_finding",
		Description: "Judge a finding, or edit an open finding of your own. " +
			"To judge, give status and note: confirmed when you reproduced it, closed with close_reason, open to reopen it. " +
			"To edit, give title, body or based_on. One call does one of the two. " +
			"When the version is old or the finding is judged already, the result shows the finding as get_challenge does, with its current version.",
		Annotations: changes,
	}, t.updateFinding)
	addTool(t, server, mcp.Tool{
		Name: "undo_verdict",
		Description: "Undo your own last verdict on a finding when it was a mistake, within 10 minutes " +
			"and before anybody changes or comments on the finding. The finding returns to what it was before. " +
			"Later, or when you learned something new, judge the finding again with update_finding.",
		Annotations: repeatableChanges,
	}, t.undoVerdict)
}

func (t tools) addFinding(ctx context.Context, actor service.Actor, input addFindingInput) (writtenFinding, error) {
	added, err := t.service.AddFinding(ctx, actor.WithIdempotencyKey(string(input.IdempotencyKey)), input.Challenge,
		model.Finding{Title: input.Title, Body: input.Body, BasedOn: input.BasedOn})
	return newWrittenFinding(added), err
}

func (t tools) updateFinding(
	ctx context.Context, actor service.Actor, input updateFindingInput,
) (writtenFinding, error) {
	edits := input.Title != nil || input.Body != nil || input.BasedOn != nil
	judges := input.Status != nil || input.CloseReason != nil || input.DuplicateOf != nil || input.Note != ""
	var updated model.Finding
	var err error
	switch {
	case edits && judges:
		return writtenFinding{}, invalidCall("edit and judge the finding in separate calls")
	case edits:
		updated, err = t.service.EditFinding(ctx, actor, input.Challenge, input.Finding, model.FindingEdit{
			Version: input.Version, Title: input.Title, Body: input.Body, BasedOn: input.BasedOn,
		})
		if errors.Is(err, service.ErrForbidden) {
			err = explained{err, "the finding is of someone else: judge it with status and note, or comment on it with add_comment"}
		}
	case input.Status != nil:
		updated, err = t.service.JudgeFinding(ctx, actor.WithIdempotencyKey(string(input.IdempotencyKey)),
			input.Challenge, input.Version, model.Verdict{
				Finding: input.Finding, Status: *input.Status, Reason: input.CloseReason,
				DuplicateOf: input.DuplicateOf, Note: input.Note,
			})
		err = nameMissingArgument(err, input)
	default:
		return writtenFinding{}, invalidCall("give status and note to judge the finding, or title, body or based_on to edit it")
	}
	if errors.Is(err, service.ErrVersionConflict) || errors.Is(err, service.ErrFindingNotOpen) ||
		errors.Is(err, service.ErrNotFound) {
		// The read tells a missing finding from a missing challenge.
		current, readErr := t.readFinding(ctx, actor, input.Challenge, input.Finding)
		if readErr != nil {
			return writtenFinding{}, readErr
		}
		return writtenFinding{}, conflict{err, findingExcerpt(actor, current)}
	}
	return newWrittenFinding(updated), err
}

// nameMissingArgument tells which argument the refused verdict lacks, when it lacks one.
func nameMissingArgument(err error, input updateFindingInput) error {
	switch {
	case errors.Is(err, service.ErrCloseReasonRequired):
		return explained{err, "close_reason is required to close a finding: dead_end, invalid or duplicate"}
	case errors.Is(err, service.ErrInvalidDuplicate) && input.DuplicateOf == nil:
		return explained{err, "give duplicate_of, the number of the original finding"}
	}
	return err
}

func (t tools) undoVerdict(ctx context.Context, actor service.Actor, input undoVerdictInput) (writtenFinding, error) {
	restored, err := t.service.UndoVerdict(ctx, actor, input.Challenge, input.Finding, input.Version)
	if errors.Is(err, service.ErrNotFound) {
		if _, readErr := t.readFinding(ctx, actor, input.Challenge, input.Finding); readErr != nil {
			return writtenFinding{}, readErr
		}
		return writtenFinding{}, invalidCall("the finding has no verdict with this version")
	}
	return newWrittenFinding(restored), err
}

func newWrittenFinding(f model.Finding) writtenFinding {
	return writtenFinding{Number: f.Number, Status: f.Status, Version: f.Version}
}

func (t tools) getFinding(
	ctx context.Context, actor service.Actor, input getFindingInput,
) (findingWithDiscussion, error) {
	f, err := t.readFinding(ctx, actor, input.Challenge, input.Finding)
	if err != nil {
		return findingWithDiscussion{}, err
	}
	if input.CommentsBefore != nil {
		return olderComments(actor, f, *input.CommentsBefore), nil
	}
	return withDiscussion(actor, f), nil
}

func (t tools) readFinding(
	ctx context.Context, actor service.Actor, challengeID string, number int64,
) (model.Finding, error) {
	c, _, err := t.service.Challenge(ctx, actor, challengeID)
	if err != nil {
		return model.Finding{}, err
	}
	for _, f := range c.Findings {
		if f.Number == number {
			return f, nil
		}
	}
	return model.Finding{}, service.ErrFindingNotFound
}

// olderComments leaves out the body and the verdicts, which the first page has.
func olderComments(actor service.Actor, f model.Finding, before int) findingWithDiscussion {
	shown := findingWithDiscussion{finding: newFinding(actor, f)}
	shown.Body = nil
	shown.Comments, shown.OmittedComments = latestDiscussion(actor, entriesBefore(f.Comments, before))
	return shown
}

func latestDiscussion(actor service.Actor, comments []model.Comment) ([]comment, *omittedEntries) {
	return latestEntries(newComments(actor, comments), maxPageBytes, readCommentsHint)
}

func withDiscussion(actor service.Actor, f model.Finding) findingWithDiscussion {
	shown := findingWithDiscussion{finding: newFinding(actor, f), Verdicts: []verdict{}}
	shown.Comments, shown.OmittedComments = latestDiscussion(actor, f.Comments)
	for _, v := range f.Verdicts {
		shown.Verdicts = append(shown.Verdicts, verdict{
			Version: v.Version, Status: v.Status, CloseReason: closeReasonOf(v), Note: optionalText(v.Note),
			authorship: authorshipOf(actor, v.Actor), At: v.At, UndoneAt: v.UndoneAt,
		})
	}
	return shown
}

func newFinding(actor service.Actor, f model.Finding) finding {
	shown := finding{
		Number: f.Number, Title: optionalText(f.Title), Status: f.Status, Body: optionalText(f.Body), BasedOn: f.BasedOn,
		authorship: authorshipOf(actor, f.Actor), At: f.At, Version: f.Version,
		BeforeUpdate: f.BeforeUpdate, Overturned: f.Overturned, CommentCount: len(f.Comments),
	}
	if f.BeforeUpdate {
		shown.ChallengeVersion = f.ChallengeVersion
	}
	for _, v := range f.Verdicts {
		if v.UndoneAt == nil {
			shown.CloseReason, shown.DuplicateOf, shown.VerdictNote = closeReasonOf(v), v.DuplicateOf, optionalText(v.Note)
		}
	}
	return shown
}

// findingExcerpt leaves out what a refuted or repeated finding says, so that nobody builds on it.
func findingExcerpt(actor service.Actor, f model.Finding) finding {
	shown := newFinding(actor, f)
	switch model.CloseReason(shown.CloseReason) {
	case model.ReasonInvalid:
		shown.Body = nil
	case model.ReasonDuplicate:
		shown.Title, shown.Body, shown.VerdictNote = nil, nil, nil
	default:
		shown.Body = excerpt(f.Body, readFindingHint)
	}
	return shown
}

func closeReasonOf(v model.Verdict) string {
	if v.Reason == nil {
		return ""
	}
	return string(*v.Reason)
}
