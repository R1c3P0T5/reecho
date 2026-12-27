package mcpserver

import (
	"context"
	"fmt"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const eventsPerPage = 100

type getUpdatesInput struct {
	Since     int64  `json:"since" jsonschema:"The cursor of the last result with the same challenge, or without one. At first that of list_challenges, or of get_challenge for one challenge"`
	Challenge string `json:"challenge,omitempty" jsonschema:"Return only the events of the challenge with this ID"`
	Own       bool   `json:"include_own,omitempty" jsonschema:"Return your own events too, such as to recall what you did"`
}

type updates struct {
	Cursor int64   `json:"cursor"`
	More   bool    `json:"more"`
	Events []event `json:"events"`

	challenge string
	since     int64
}

func (u updates) received() receivedEvents { return receivedEvents{u.challenge, u.since, u.Cursor} }

type event struct {
	At            time.Time `json:"at"`
	CompetitionID *string   `json:"competition,omitempty"`
	ChallengeID   *string   `json:"challenge,omitempty"`
	eventContent
}

type eventContent struct {
	authorship
	Summary     string             `json:"summary"`
	Finding     *int64             `json:"finding,omitempty"`
	CloseReason *model.CloseReason `json:"close_reason,omitempty"`
	Text        *untrustedText     `json:"text,omitempty"`
	Note        *untrustedText     `json:"note,omitempty"`
	Result      *untrustedText     `json:"result,omitempty"`
}

func (t tools) addEvents(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: "get_updates",
		Description: "List what others in the team and their agents did after a cursor. " +
			"Use it during long work and before you write, to see new findings, verdicts and claims. " +
			"The text is the name, note, title or first line of what the event is about. Titles and claim notes are as they are now, " +
			"close_reason tells how the finding is closed, and note why, both as of its latest verdict. The result of a claim says how that work went. " +
			"Your own events are left out, except a claim that expired. " +
			"Give the cursor of each result as since of the next call. When more is true, call it again at once. " +
			"With challenge, the cursor skips the events elsewhere: use it only for the same challenge, and keep the cursor of the calls without challenge apart.",
		Annotations: reads,
	}, t.getUpdates)
}

func (t tools) getUpdates(ctx context.Context, actor service.Actor, input getUpdatesInput) (updates, error) {
	if input.Challenge != "" {
		// TeamEvents has no events for an unknown challenge, and no error.
		if _, _, err := t.service.ChallengeEvents(ctx, actor, input.Challenge, 0, 1); err != nil {
			return updates{}, err
		}
	}
	page, err := t.service.TeamEvents(ctx, actor, actor.TeamID(), input.Challenge, input.Since, eventsPerPage)
	shown := updates{Cursor: page.Cursor, More: page.More, Events: []event{}, challenge: input.Challenge, since: input.Since}
	for _, e := range page.Events {
		// It says nothing about the work of the team.
		if e.Type == model.EventMemberProfileChanged {
			continue
		}
		// An expired claim is news to the agent that made it.
		if !input.Own && actor.Wrote(e.Actor) && e.Type != model.EventClaimExpired {
			continue
		}
		shown.Events = append(shown.Events, event{
			At: e.At, CompetitionID: e.CompetitionID, ChallengeID: e.ChallengeID, eventContent: newEventContent(actor, e),
		})
	}
	return shown, err
}

func newEventContent(actor service.Actor, e model.Event) eventContent {
	summary, text := describe(e)
	content := eventContent{authorship: authorshipOf(actor, e.Actor), Summary: summary, Text: optionalText(text)}
	switch {
	case e.Finding != nil:
		content.Finding, content.CloseReason = &e.Finding.Number, e.Finding.CloseReason
		content.Text = titleOf(e.Finding.Title, e.Finding.CloseReason)
		content.Note = closingNote(e)
	case e.ClaimNote != nil:
		content.Text = optionalText(*e.ClaimNote)
		if e.Type == model.EventClaimReleased || e.Type == model.EventClaimExpired {
			content.Result = optionalText(*e.ClaimResult)
		}
	}
	return content
}

// closingNote is the reason that a verdict gave for closing a finding. A duplicate shows none, like its finding.
func closingNote(e model.Event) *untrustedText {
	reason := e.Finding.CloseReason
	if e.Data["to"] != string(model.FindingClosed) || reason == nil || *reason == model.ReasonDuplicate {
		return nil
	}
	return optionalText(*e.Finding.VerdictNote)
}

// describe keeps the text that someone wrote out of the summary.
func describe(e model.Event) (summary, text string) {
	name, _ := e.Data["name"].(string)
	headline, _ := e.Data["headline"].(string)
	switch e.Type {
	case model.EventTeamChanged:
		return "changed the " + changedFields(e) + " of the team", ""
	case model.EventInviteAdded:
		return "added an invite", name
	case model.EventInviteDeleted:
		return "deleted an invite", name
	case model.EventChallengeAdded:
		return "added the challenge", name
	case model.EventChallengeUpdated:
		return "changed the " + changedFields(e) + " of the challenge", ""
	case model.EventChallengeMoved:
		return describeMove(e)
	case model.EventChallengeDeleted:
		return "deleted the challenge", name
	case model.EventAssigned:
		return "assigned a member to the challenge", ""
	case model.EventUnassigned:
		return "unassigned a member from the challenge", ""
	case model.EventClaimed:
		return "claimed work on the challenge", ""
	case model.EventClaimRenewed:
		return "renewed the claim on the challenge", ""
	case model.EventClaimReleased:
		return "released a claim on the challenge", ""
	case model.EventClaimExpired:
		return "claim on the challenge expired", ""
	case model.EventFindingAdded:
		return "added " + findingIn(e), ""
	case model.EventFindingEdited:
		return "edited " + findingIn(e), ""
	case model.EventFindingJudged:
		return describeVerdict(e), ""
	case model.EventVerdictUndone:
		return "undid a verdict and " + describeVerdict(e), ""
	case model.EventCommented:
		if e.Data["finding"] == nil {
			return "commented on the challenge", ""
		}
		return "commented on " + findingIn(e), ""
	case model.EventFlagAdded:
		return fmt.Sprintf("saved flag %v", e.Data["flag"]), ""
	case model.EventFlagJudged:
		return describeFlagJudgment(e), ""
	case model.EventAttachmentAdded:
		return fmt.Sprintf("added version %v of a file to the challenge", e.Data["version"]), name
	case model.EventAttachmentDeleted:
		return fmt.Sprintf("deleted a file of the team, %v versions, %v bytes in the last one",
			e.Data["versions"], e.Data["size"]), name
	case model.EventAttachmentRestored:
		return "restored a deleted file of the team", name
	case model.EventAttachmentPurged:
		return "permanently deleted a file of the team", name
	case model.EventWriteupUpdated:
		return fmt.Sprintf("wrote version %v of the writeup", e.Data["version"]), ""
	case model.EventWriteupAuthorChanged:
		if e.Data["user"] == nil {
			return "returned the writeup of the challenge to its default author", ""
		}
		return "named a member as the author of the writeup", ""
	case model.EventWriteupCompleted:
		return fmt.Sprintf("marked version %v of the writeup as complete", e.Data["version"]), ""
	case model.EventWriteupReopened:
		return "reopened the writeup, which is no longer complete", ""
	case model.EventAnnouncementAdded:
		return "passed on an announcement of the organizers", headline
	case model.EventAnnouncementEdited:
		return describeAnnouncementEdit(e), headline
	case model.EventAnnouncementDeleted:
		return "deleted an announcement of the organizers", headline
	case model.EventAPITokenAdded:
		return "added an API token", name
	case model.EventAPITokenRevoked:
		return "revoked an API token", name
	case model.EventMemberPasswordReset:
		return "reset their password with a link", ""
	case model.EventMemberChanged:
		return describeMember(e), name
	case model.EventCompetitionChanged:
		if e.Data["changed"] != nil {
			return "changed the " + changedFields(e) + " of the competition", ""
		}
		switch e.Data["change"] {
		case "logo_set":
			return "set the logo of the competition", ""
		case "logo_removed":
			return "removed the logo of the competition", ""
		}
		return fmt.Sprintf("%v the competition", e.Data["change"]), name
	case model.EventPlatformConnectionChanged:
		return fmt.Sprintf("%v the CTFd connection of the competition", e.Data["change"]), ""
	case model.EventPlatformSyncRequested:
		return "requested a sync with CTFd", ""
	case model.EventPlatformAccountChanged:
		return "changed the member of a CTFd account", ""
	case model.EventSolversChanged:
		return fmt.Sprintf("changed who CTFd names as the solver of %v challenges", e.Data["count"]), ""
	case model.EventChallengeLinked:
		return "linked the challenge to CTFd", ""
	case model.EventChallengeUnlinked:
		return "unlinked the challenge from CTFd, which has another one under its ID", ""
	case model.EventHintsUnlocked:
		return "added the content of hints to the challenge", ""
	case model.EventPointsChanged:
		return fmt.Sprintf("changed the points of %v challenges", e.Data["count"]), ""
	case model.EventChallengesImported:
		return fmt.Sprintf("challenges added by the sync: %v", e.Data["count"]), ""
	case model.EventAnnouncementsImported:
		return fmt.Sprintf("announcements added by the sync: %v", e.Data["count"]), ""
	}
	return string(e.Type), ""
}

func describeMove(e model.Event) (summary, note string) {
	note, _ = e.Data["note"].(string)
	if e.Data["from"] == e.Data["to"] {
		return "changed the note on the state of the challenge", note
	}
	return fmt.Sprintf("moved the challenge from %v to %v", e.Data["from"], e.Data["to"]), note
}

// describeFlagJudgment leaves the note out, because a person may have written the flag into it.
func describeFlagJudgment(e model.Event) string {
	summary := fmt.Sprintf("moved flag %v from %v to %v", e.Data["flag"], e.Data["from"], e.Data["to"])
	if e.Data["to"] == string(model.FlagRejected) {
		summary += "; get_flags shows the note of the judgment"
	}
	return summary
}

func describeAnnouncementEdit(e model.Event) string {
	switch e.Data["change"] {
	case "linked":
		return "linked an announcement of the organizers to the challenge"
	case "unlinked":
		return "unlinked an announcement of the organizers from the challenge"
	case "withdrawn":
		return "found an announcement of the organizers withdrawn"
	case "restored":
		return "found a withdrawn announcement of the organizers published again"
	}
	return "changed the text of an announcement of the organizers"
}

func describeVerdict(e model.Event) string {
	summary := fmt.Sprintf("moved %s from %v to %v", findingIn(e), e.Data["from"], e.Data["to"])
	if reason := e.Data["reason"]; reason != nil {
		summary += fmt.Sprintf(" as %v", reason)
	}
	return summary
}

func describeMember(e model.Event) string {
	switch {
	case e.Data["from"] == nil:
		return "joined the team"
	case e.Data["to"] != nil:
		return fmt.Sprintf("changed the role of a member from %v to %v", e.Data["from"], e.Data["to"])
	case e.Data["user"] == e.Actor.User.ID:
		return "left the team"
	}
	return "removed a member"
}

func findingIn(e model.Event) string { return fmt.Sprintf("finding %v", e.Data["finding"]) }

func changedFields(e model.Event) string {
	changed, _ := e.Data["changed"].(map[string]any)
	return strings.Join(slices.Sorted(maps.Keys(changed)), ", ")
}
