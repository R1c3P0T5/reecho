package mcpserver

import (
	"context"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type competition struct {
	ID         string         `json:"id"`
	Name       untrustedText  `json:"name"`
	StartsAt   *time.Time     `json:"starts_at,omitempty"`
	EndsAt     *time.Time     `json:"ends_at,omitempty"`
	FlagFormat *untrustedText `json:"flag_format,omitempty"`
	Solved     int            `json:"solved"`
	Total      int            `json:"total"`
}

type competitionList struct {
	Competitions []competition `json:"competitions"`
}

const listChallengesTool = "list_challenges"

type listChallengesInput struct {
	Competition       string                `json:"competition" jsonschema:"The ID of the competition, from list_competitions"`
	State             *model.ChallengeState `json:"state,omitempty" jsonschema:"Return only the challenges in this state"`
	Category          string                `json:"category,omitempty" jsonschema:"Return only the challenges of this category, in any case"`
	AnnouncementsFrom *int                  `json:"announcements_from,omitempty" jsonschema:"The position that a cut announcement or omitted_announcements names. The result then has only the announcements from there"`
}

type challengeList struct {
	Cursor               int64              `json:"cursor"`
	Challenges           []challengeSummary `json:"challenges,omitzero"`
	Announcements        []announcement     `json:"announcements,omitempty"`
	OmittedAnnouncements *omittedEntries    `json:"omitted_announcements,omitempty"`
}

type challengeSummary struct {
	ID          string               `json:"id"`
	Name        untrustedText        `json:"name"`
	Category    *untrustedText       `json:"category,omitempty"`
	Points      *int64               `json:"points,omitempty"`
	State       model.ChallengeState `json:"state"`
	StateNote   *untrustedText       `json:"state_note,omitempty"`
	Claims      []claim              `json:"claims"`
	Findings    model.FindingCounts  `json:"findings"`
	LastFinding *lastFinding         `json:"last_finding,omitempty"`
	Writeup     *listedWriteup       `json:"writeup,omitempty"`
}

type listedWriteup struct {
	Version    int64 `json:"version"`
	IsComplete bool  `json:"is_complete"`
}

type lastFinding struct {
	Number int64         `json:"number"`
	Title  untrustedText `json:"title"`
}

func (t tools) addCompetitions(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: "list_competitions",
		Description: "List the competitions of the team. Use it first, to get the ID that list_challenges needs. " +
			"flag_format tells what a flag of the competition looks like.",
		Annotations: reads,
	}, t.listCompetitions)
	addTool(t, server, mcp.Tool{
		Name: listChallengesTool,
		Description: "List the challenges of a competition with their state, active claims, findings count and last finding that is not closed. " +
			"Use it to choose what to work on: prefer a challenge that nobody has claimed. " +
			"A long list has solved and closed challenges too: give state or category to shorten it. " +
			"writeup is there once someone has written one, and is_complete tells whether a member has marked it as complete. " +
			"announcements are what the organizers said during the competition, newest first, with the challenges that they are about: " +
			"one without a challenge is about the competition, and one that is withdrawn no longer applies. " +
			"Give the cursor to get_updates as since.",
		Annotations: reads,
	}, t.listChallenges)
}

func (t tools) listCompetitions(ctx context.Context, actor service.Actor, _ struct{}) (competitionList, error) {
	found, err := t.service.Competitions(ctx, actor, actor.TeamID())
	list := competitionList{Competitions: []competition{}}
	for _, c := range found {
		// The summary lacks the flag format.
		details, err := t.service.Competition(ctx, actor, c.ID)
		if err != nil {
			return list, err
		}
		list.Competitions = append(list.Competitions, competition{
			ID: c.ID, Name: untrusted(c.Name), StartsAt: c.StartsAt, EndsAt: c.EndsAt, FlagFormat: optionalText(details.FlagFormat),
			Solved: c.Solved, Total: c.Total,
		})
	}
	return list, err
}

func (t tools) listChallenges(
	ctx context.Context, actor service.Actor, input listChallengesInput,
) (challengeList, error) {
	// The announcements come first, so that the older cursor misses nothing of either.
	announcements, cursor, err := t.service.Announcements(ctx, actor, input.Competition)
	if err != nil {
		return challengeList{}, err
	}
	list := challengeList{Cursor: cursor}
	if input.AnnouncementsFrom != nil {
		list.Announcements, list.OmittedAnnouncements = announcementsFrom(actor, announcements, *input.AnnouncementsFrom, listChallengesTool)
		return list, nil
	}
	list.Announcements, list.OmittedAnnouncements = announcementExcerpts(actor, announcements, listChallengesTool)
	board, err := t.service.Board(ctx, actor, input.Competition)
	if err != nil {
		return list, err
	}
	list.Challenges = []challengeSummary{}
	for _, c := range board.Challenges {
		if input.State != nil && c.State != *input.State ||
			input.Category != "" && !strings.EqualFold(c.Category, input.Category) {
			continue
		}
		summary := challengeSummary{
			ID: c.ID, Name: untrusted(c.Name), Category: optionalText(c.Category), Points: c.Points,
			State: c.State, StateNote: optionalText(c.StateNote),
			Claims: activeClaims(actor, c.Claims), Findings: c.Findings,
			LastFinding: newLastFinding(c),
		}
		if w := c.Writeup; w != nil {
			summary.Writeup = &listedWriteup{Version: w.Version, IsComplete: w.Completed != nil}
		}
		list.Challenges = append(list.Challenges, summary)
	}
	return list, err
}

func newLastFinding(c model.BoardChallenge) *lastFinding {
	if c.LastFinding == nil {
		return nil
	}
	return &lastFinding{Number: c.LastFinding.Number, Title: untrusted(c.LastFinding.Title)}
}
