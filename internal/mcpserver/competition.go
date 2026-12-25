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

type listChallengesInput struct {
	Competition string                `json:"competition" jsonschema:"The ID of the competition, from list_competitions"`
	State       *model.ChallengeState `json:"state,omitempty" jsonschema:"Return only the challenges in this state"`
	Category    string                `json:"category,omitempty" jsonschema:"Return only the challenges of this category, in any case"`
}

type challengeList struct {
	Cursor     int64              `json:"cursor"`
	Challenges []challengeSummary `json:"challenges"`
}

type challengeSummary struct {
	ID        string               `json:"id"`
	Name      untrustedText        `json:"name"`
	Category  *untrustedText       `json:"category,omitempty"`
	Points    *int64               `json:"points,omitempty"`
	State     model.ChallengeState `json:"state"`
	StateNote *untrustedText       `json:"state_note,omitempty"`
	assignment
	Claims      []claim             `json:"claims"`
	Findings    model.FindingCounts `json:"findings"`
	LastFinding *lastFinding        `json:"last_finding,omitempty"`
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
		Name: "list_challenges",
		Description: "List the challenges of a competition with their state, assignees, active claims, findings count and last finding that is not closed. " +
			"Use it to choose what to work on: prefer a challenge that nobody has claimed. " +
			"Its assignees are the members meant to work on it; assigned_to_owner means that your owner is one. " +
			"A long list has solved and closed challenges too: give state or category to shorten it. " +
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
	board, err := t.service.Board(ctx, actor, input.Competition)
	list := challengeList{Cursor: board.Cursor, Challenges: []challengeSummary{}}
	if err != nil {
		return list, err
	}
	names, err := t.memberNames(ctx, actor)
	for _, c := range board.Challenges {
		if input.State != nil && c.State != *input.State ||
			input.Category != "" && !strings.EqualFold(c.Category, input.Category) {
			continue
		}
		summary := challengeSummary{
			ID: c.ID, Name: untrusted(c.Name), Category: optionalText(c.Category), Points: c.Points,
			State: c.State, StateNote: optionalText(c.StateNote),
			assignment: assignmentOf(actor, c.Assignees, names), Claims: activeClaims(actor, c.Claims), Findings: c.Findings,
			LastFinding: newLastFinding(c),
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
