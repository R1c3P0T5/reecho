package mcpserver

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const getChallengeTool = "get_challenge"

type getChallengeInput struct {
	Challenge         string `json:"challenge" jsonschema:"The ID of the challenge, from list_challenges"`
	DescriptionFrom   *int   `json:"description_from,omitempty" jsonschema:"The position in bytes that a cut description names, to read on from there. The result has only the parts that you ask for with this and the next arguments. When its version differs from the last result, these parts may have changed: start again without the arguments"`
	HintsFrom         *int   `json:"hints_from,omitempty" jsonschema:"The position that a cut hint or omitted_hints names, to read the hints from there"`
	AnnouncementsFrom *int   `json:"announcements_from,omitempty" jsonschema:"The position that a cut announcement or omitted_announcements names, to read the announcements from there"`
	CommentsBefore    *int   `json:"comments_before,omitempty" jsonschema:"The count in omitted_comments, to read the comments before those of the last result"`
}

// workState is a state that an agent may move a challenge from and to.
type workState string

type moveChallengeInput struct {
	Challenge string    `json:"challenge" jsonschema:"The ID of the challenge"`
	From      workState `json:"from" jsonschema:"The state that you read"`
	To        workState `json:"to" jsonschema:"open: nobody works on it. doing: someone does. stuck: tried without progress, needs help. review: has a result that a person must check"`
	Note      string    `json:"note,omitempty" jsonschema:"One line that replaces the state note, such as where you are stuck, at most 200 characters. An absent note clears it. @name in a new note notifies that member of the team. Never a flag"`
}

type challengeState struct {
	State     model.ChallengeState `json:"state"`
	StateNote *untrustedText       `json:"state_note,omitempty"`
}

type challenge struct {
	ID                   string               `json:"id"`
	CompetitionID        string               `json:"competition"`
	Name                 untrustedText        `json:"name"`
	Category             *untrustedText       `json:"category,omitempty"`
	Author               *untrustedText       `json:"author,omitempty"`
	Points               *int64               `json:"points,omitempty"`
	Description          *untrustedText       `json:"description,omitempty"`
	Connection           *untrustedText       `json:"connection,omitempty"`
	Version              int64                `json:"version"`
	UpdatedAt            time.Time            `json:"updated_at"`
	ContentVersion       int64                `json:"content_version"`
	ContentUpdatedAt     *time.Time           `json:"content_updated_at,omitempty"`
	State                model.ChallengeState `json:"state"`
	StateSince           time.Time            `json:"state_since"`
	StateNote            *untrustedText       `json:"state_note,omitempty"`
	ManagedBy            model.Manager        `json:"managed_by"`
	Locked               bool                 `json:"locked,omitempty"`
	HasPictures          bool                 `json:"has_pictures,omitempty" jsonschema:"The description or a hint has pictures, which can be part of the challenge. This tool does not show them: ask a person"`
	Hints                []hint               `json:"hints,omitempty"`
	OmittedHints         *omittedEntries      `json:"omitted_hints,omitempty"`
	Attachments          []attachmentSummary  `json:"attachments,omitempty"`
	OmittedAttachments   *omittedEntries      `json:"omitted_attachments,omitempty"`
	Announcements        []announcement       `json:"announcements,omitempty"`
	OmittedAnnouncements *omittedEntries      `json:"omitted_announcements,omitempty"`
	Claims               []claim              `json:"claims"`
	Findings             []finding            `json:"findings"`
	// The older ones are left out of a long challenge.
	OmittedFindings *omittedFindings `json:"omitted_findings,omitempty"`
	Comments        []comment        `json:"comments"`
	OmittedComments *omittedEntries  `json:"omitted_comments,omitempty"`
	Flags           []flag           `json:"flags"`
	OmittedFlags    *omittedEntries  `json:"omitted_flags,omitempty"`
	Writeup         *writeupVersion  `json:"writeup,omitempty"`
	Cursor          int64            `json:"cursor"`
}

func (c challenge) received() receivedEvents { return receivedEvents{c.ID, 0, c.Cursor} }

// challengePage has only the parts that the agent asks for.
type challengePage struct {
	ID                   string          `json:"id"`
	Version              int64           `json:"version"`
	Description          *untrustedText  `json:"description,omitempty"`
	Hints                []hint          `json:"hints,omitzero"`
	OmittedHints         *omittedEntries `json:"omitted_hints,omitempty"`
	Announcements        []announcement  `json:"announcements,omitzero"`
	OmittedAnnouncements *omittedEntries `json:"omitted_announcements,omitempty"`
	Comments             []comment       `json:"comments,omitzero"`
	OmittedComments      *omittedEntries `json:"omitted_comments,omitempty"`
}

type hint struct {
	Title   *untrustedText `json:"title,omitempty"`
	Cost    int64          `json:"cost"`
	Locked  bool           `json:"locked,omitempty"`
	Content *untrustedText `json:"content,omitempty"`
}

type comment struct {
	authorship
	At   time.Time      `json:"at"`
	Text *untrustedText `json:"text"`
}

func (t tools) addChallenges(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: getChallengeTool,
		Description: "Read a challenge with its active claims, findings, comments and flags without their text. Use it before any work on the challenge: " +
			"findings closed as dead_end are what does not work, and claims are what others do now. " +
			"content_version is the last version that changed the description or files. " +
			"A finding with before_update was written and last confirmed before it, so check that it still holds. " +
			"Confirming it then clears the mark; reopen a confirmed one first. " +
			"get_challenge_changes with its challenge_version as since_version shows what changed. " +
			"One with overturned was confirmed once and is not any more, so check what is based on it. A flag based on one has premise_overturned. " +
			"What you wrote yourself has is_own. " +
			"When managed_by is platform, the name, category, author, points, description, connection, hints and files come from the CTFd platform and only a sync changes them. " +
			"A locked challenge shows its content after its prerequisites are solved there, and a locked hint after someone unlocks it there. " +
			"Attachments are the files, and download_attachment gets one. " +
			"One with not_stored_reason has other content on CTFd, which is not stored here: ask a person to download it there. " +
			"announcements are what the organizers said about the challenge, newest first, and actor is who passed it on, or system for a sync. " +
			"One that is withdrawn no longer applies: the organizers have deleted it. text_incomplete means that the rest is only on CTFd. " +
			"When the newest that applies says that it is broken, stop, and release your claim with that as the result. " +
			"writeup tells that someone wrote how to solve the challenge: get_writeup reads it. " +
			"One with is_complete has been marked as complete by a member. " +
			"Long text is cut, with its full_length in bytes. Later hints and attachments and old announcements, findings, comments and flags of a long challenge are left out. " +
			"Each says how to read the rest: do so when you need it, with one call after the other until nothing is left out. " +
			"Give the cursor to get_updates as since only together with this challenge: without it, you would miss what happened elsewhere. " +
			"Keep it apart from the cursor of a get_updates without a challenge.",
		Annotations: reads,
	}, t.getChallenge)
	addTool(t, server, mcp.Tool{
		Name: "move_challenge",
		Description: "Move a challenge between open, doing, stuck and review. " +
			"Only people move a challenge into or out of solved and closed. " +
			"A move to doing claims the work. A move to open ends your claim, and is refused while others work. " +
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
	if input.DescriptionFrom != nil || input.HintsFrom != nil ||
		input.AnnouncementsFrom != nil || input.CommentsBefore != nil {
		return pageOf(actor, c, input), nil
	}
	shown := challenge{
		HasPictures: service.ShowsPictures(c),
		ID:          c.ID, CompetitionID: c.CompetitionID, Name: untrusted(c.Name), Category: optionalText(c.Category),
		Author: optionalText(c.Author), Points: c.Points, Connection: optionalText(c.Connection),
		Version: c.Version, UpdatedAt: c.UpdatedAt, ContentVersion: c.ContentVersion, ContentUpdatedAt: c.ContentUpdatedAt,
		State: c.State, StateSince: c.StateSince, StateNote: optionalText(c.StateNote),
		ManagedBy: c.ManagedBy, Locked: c.Locked,
		Claims: activeClaims(actor, c.Claims), Cursor: cursor,
	}
	if w := c.Writeup; w != nil {
		shown.Writeup = &writeupVersion{
			Version: w.Version, authorship: authorshipOf(actor, w.Actor), At: w.At, IsComplete: w.Completed != nil,
		}
	}
	shown.Hints, shown.OmittedHints = firstEntries(hintExcerpts(c.Hints), maxHintsBytes, readHintsHint)
	shown.Attachments, shown.OmittedAttachments = firstEntries(summarizeAttachments(c.Attachments), maxAttachmentsBytes, readAttachmentsHint)
	shown.Announcements, shown.OmittedAnnouncements = announcementExcerpts(actor, c.Announcements, getChallengeTool)
	shown.Description = textFrom(c.Description, 0, maxDescriptionBytes-sizeOf(shown.Hints)-
		sizeOf(shown.Attachments)-sizeOf(shown.Announcements), readDescriptionHint)
	shown.Findings, shown.OmittedFindings = latestFindings(actor, c.Findings)
	shown.Flags, shown.OmittedFlags = latestFlags(newFlags(c.Flags))
	comments := newComments(actor, c.Comments)
	first := firstWithin(comments, maxCommentsBytes)
	shown.Comments, shown.OmittedComments = comments[first:], omittedBefore(first, readChallengeCommentsHint)
	return shown, nil
}

func pageOf(actor service.Actor, c model.Challenge, input getChallengeInput) challengePage {
	page := challengePage{ID: c.ID, Version: c.Version}
	if input.DescriptionFrom != nil {
		page.Description = textFrom(c.Description, *input.DescriptionFrom, maxPageBytes, readDescriptionHint)
	}
	if input.HintsFrom != nil {
		page.Hints, page.OmittedHints = entriesFrom(newHints(c.Hints), *input.HintsFrom, maxPageBytes, readHintsHint)
	}
	if input.AnnouncementsFrom != nil {
		page.Announcements, page.OmittedAnnouncements = announcementsFrom(actor, c.Announcements, *input.AnnouncementsFrom, getChallengeTool)
	}
	if input.CommentsBefore != nil {
		page.Comments, page.OmittedComments = latestEntries(
			newComments(actor, entriesBefore(c.Comments, *input.CommentsBefore)), maxPageBytes, readChallengeCommentsHint)
	}
	return page
}

func newHints(hints []model.Hint) []hint {
	shown := []hint{}
	for _, h := range hints {
		entry := hint{Title: optionalText(h.Title), Cost: h.Cost, Locked: h.Content == nil}
		if h.Content != nil {
			entry.Content = optionalText(*h.Content)
		}
		shown = append(shown, entry)
	}
	return shown
}

func hintExcerpts(hints []model.Hint) []hint {
	shown := newHints(hints)
	for position, h := range shown {
		if h.Content != nil {
			shown[position].Content = excerpt(h.Content.Text, fmt.Sprintf(readHintsHint, position))
		}
	}
	return shown
}

func newComments(actor service.Actor, comments []model.Comment) []comment {
	shown := []comment{}
	for _, c := range comments {
		shown = append(shown, comment{authorship: authorshipOf(actor, c.Actor), At: c.At, Text: optionalText(c.Text)})
	}
	return shown
}
