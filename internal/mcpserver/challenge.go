package mcpserver

import (
	"context"
	"errors"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type getChallengeInput struct {
	Challenge       string `json:"challenge" jsonschema:"The ID of the challenge, from list_challenges"`
	DescriptionFrom *int   `json:"description_from,omitempty" jsonschema:"The position in bytes that a cut description names, to read on from there. When version differs from the last result, the description may have changed: start again without this argument. The result has nothing else but the older comments that you ask for"`
	CommentsBefore  *int   `json:"comments_before,omitempty" jsonschema:"The count in omitted_comments, to read the comments before those of the last result. The result has nothing else but the part of the description that you ask for"`
}

// workState is a state that an agent may move a challenge from and to.
type workState string

type moveChallengeInput struct {
	Challenge string    `json:"challenge" jsonschema:"The ID of the challenge"`
	From      workState `json:"from" jsonschema:"The state that you read"`
	To        workState `json:"to" jsonschema:"open: nobody works on it. doing: someone does. stuck: tried without progress, needs help. review: has a result that a person must check"`
	Note      string    `json:"note,omitempty" jsonschema:"One line that replaces the state note, such as where you are stuck. An absent note clears it. Never a flag"`
}

type challengeState struct {
	State     model.ChallengeState `json:"state"`
	StateNote *untrustedText       `json:"state_note,omitempty"`
}

type challenge struct {
	ID            string               `json:"id"`
	CompetitionID string               `json:"competition"`
	Name          untrustedText        `json:"name"`
	Category      *untrustedText       `json:"category,omitempty"`
	Points        *int64               `json:"points,omitempty"`
	Description   *untrustedText       `json:"description,omitempty"`
	Connection    *untrustedText       `json:"connection,omitempty"`
	Version       int64                `json:"version"`
	UpdatedAt     time.Time            `json:"updated_at"`
	State         model.ChallengeState `json:"state"`
	StateSince    time.Time            `json:"state_since"`
	StateNote     *untrustedText       `json:"state_note,omitempty"`
	Claims        []claim              `json:"claims"`
	Findings      []finding            `json:"findings"`
	// The older ones are left out of a long challenge.
	OmittedFindings *omittedFindings `json:"omitted_findings,omitempty"`
	Comments        []comment        `json:"comments"`
	OmittedComments *omittedEntries  `json:"omitted_comments,omitempty"`
	Flags           []flag           `json:"flags"`
	OmittedFlags    *omittedEntries  `json:"omitted_flags,omitempty"`
	Cursor          int64            `json:"cursor"`
}

// challengePage has only the parts that the agent asks for.
type challengePage struct {
	ID              string          `json:"id"`
	Version         int64           `json:"version"`
	Description     *untrustedText  `json:"description,omitempty"`
	Comments        []comment       `json:"comments,omitzero"`
	OmittedComments *omittedEntries `json:"omitted_comments,omitempty"`
}

type comment struct {
	authorship
	At   time.Time      `json:"at"`
	Text *untrustedText `json:"text"`
}

func (t tools) addChallenges(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: "get_challenge",
		Description: "Read a challenge with its active claims, findings, comments and flags without their text. Use it before any work on the challenge: " +
			"findings closed as dead_end are what does not work, and claims are what others do now. " +
			"A finding with before_update is older than the last change of the challenge. " +
			"One with overturned was confirmed once and is not any more, so check what is based on it. A flag based on one has premise_overturned. " +
			"What you wrote yourself has is_own. " +
			"Long text is cut, with its full_length in bytes. Old findings, comments and flags of a long challenge are left out. " +
			"Each says how to read the rest: do so when you need it, with one call after the other until nothing is left out. " +
			"Give the cursor to get_updates as since only together with this challenge: without it, you would miss what happened elsewhere. " +
			"Keep it apart from the cursor of a get_updates without a challenge.",
		Annotations: reads,
	}, t.getChallenge)
	addTool(t, server, mcp.Tool{
		Name: "move_challenge",
		Description: "Move a challenge between open, doing, stuck and review. " +
			"Only people move a challenge into or out of solved and closed. " +
			"When the challenge is no longer in the state from, the result shows its current state.",
		Annotations: changes,
	}, t.moveChallenge)
}

func (t tools) moveChallenge(ctx context.Context, actor service.Actor, input moveChallengeInput) (challengeState, error) {
	moved, err := t.service.MoveChallenge(ctx, actor, input.Challenge,
		model.ChallengeState(input.From), model.ChallengeState(input.To), input.Note)
	if !errors.Is(err, service.ErrStateChanged) && !errors.Is(err, service.ErrForbidden) {
		return newChallengeState(moved), err
	}
	current, _, readErr := t.service.Challenge(ctx, actor, input.Challenge)
	if readErr != nil {
		return challengeState{}, readErr
	}
	if current.State == model.StateSolved || current.State == model.StateClosed {
		err = service.ErrChallengeFinished
	}
	if errors.Is(err, service.ErrForbidden) {
		return challengeState{}, err
	}
	return challengeState{}, conflict{err, newChallengeState(current)}
}

func newChallengeState(c model.Challenge) challengeState {
	return challengeState{State: c.State, StateNote: optionalText(c.StateNote)}
}

func (t tools) getChallenge(ctx context.Context, actor service.Actor, input getChallengeInput) (any, error) {
	c, cursor, err := t.service.Challenge(ctx, actor, input.Challenge)
	if err != nil {
		return nil, err
	}
	if input.DescriptionFrom != nil || input.CommentsBefore != nil {
		return pageOf(actor, c, input), nil
	}
	shown := challenge{
		ID: c.ID, CompetitionID: c.CompetitionID, Name: untrusted(c.Name), Category: optionalText(c.Category),
		Points: c.Points, Description: descriptionFrom(c.Description, 0, maxDescriptionBytes), Connection: optionalText(c.Connection),
		Version: c.Version, UpdatedAt: c.UpdatedAt,
		State: c.State, StateSince: c.StateSince, StateNote: optionalText(c.StateNote),
		Claims: activeClaims(actor, c.Claims), Cursor: cursor,
	}
	shown.Findings, shown.OmittedFindings = latestFindings(actor, c.Findings)
	shown.Flags, shown.OmittedFlags = latestEntries(newFlags(c.Flags), maxFlagsBytes, readFlagsHint)
	comments := newComments(actor, c.Comments)
	first := firstWithin(comments, maxCommentsBytes)
	shown.Comments, shown.OmittedComments = comments[first:], omittedBefore(first, readChallengeCommentsHint)
	return shown, nil
}

func pageOf(actor service.Actor, c model.Challenge, input getChallengeInput) challengePage {
	page := challengePage{ID: c.ID, Version: c.Version}
	if input.DescriptionFrom != nil {
		page.Description = descriptionFrom(c.Description, *input.DescriptionFrom, maxPageBytes)
	}
	if input.CommentsBefore != nil {
		page.Comments, page.OmittedComments = latestEntries(
			newComments(actor, entriesBefore(c.Comments, *input.CommentsBefore)), maxPageBytes, readChallengeCommentsHint)
	}
	return page
}

func newComments(actor service.Actor, comments []model.Comment) []comment {
	shown := []comment{}
	for _, c := range comments {
		shown = append(shown, comment{authorship: authorshipOf(actor, c.Actor), At: c.At, Text: optionalText(c.Text)})
	}
	return shown
}
