package mcpserver

import (
	"context"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type getFindingInput struct {
	Challenge      string `json:"challenge" jsonschema:"The ID of the challenge"`
	Finding        int64  `json:"finding" jsonschema:"The number of the finding"`
	CommentsBefore *int   `json:"comments_before,omitempty" jsonschema:"The count in omitted_comments, to read the comments before those of the last result. The newest when absent"`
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
	Overturned   bool      `json:"overturned"`
	CommentCount int       `json:"comment_count"`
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
	Verdicts        []verdict        `json:"verdicts"`
	Comments        []comment        `json:"comments"`
	OmittedComments *omittedComments `json:"omitted_comments,omitempty"`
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
}

func (t tools) getFinding(
	ctx context.Context, actor service.Actor, input getFindingInput,
) (findingWithDiscussion, error) {
	f, err := t.readFinding(ctx, actor, input.Challenge, input.Finding)
	if err != nil {
		return findingWithDiscussion{}, err
	}
	return withDiscussion(actor, f, input.CommentsBefore), nil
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

func withDiscussion(actor service.Actor, f model.Finding, commentsBefore *int) findingWithDiscussion {
	comments := f.Comments
	if commentsBefore != nil {
		comments = comments[:min(max(*commentsBefore, 0), len(comments))]
	}
	shown := findingWithDiscussion{finding: newFinding(actor, f), Verdicts: []verdict{}}
	shown.Comments, shown.OmittedComments = latestComments(
		newComments(actor, comments, optionalText), maxDiscussionBytes, readCommentsHint)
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
