package mcpserver

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type claimWorkInput struct {
	Challenge string         `json:"challenge" jsonschema:"The ID of the challenge"`
	Note      *string        `json:"note,omitempty" jsonschema:"One line on what you are about to try, at most 200 characters. When absent, a renewed claim keeps its note, unless its finding changes. Never a flag"`
	Finding   claimedFinding `json:"finding,omitzero" jsonschema:"The number of the finding that you follow up, null for the whole challenge. When absent, a renewed claim keeps its finding"`
	Minutes   *int64         `json:"minutes,omitempty" jsonschema:"Only for a long run without writes: how long this claim lasts without one. When absent, what the claim was given, or else the time of the team"`
}

// claimedFinding tells null, the challenge as a whole, from an absent finding.
type claimedFinding struct{ number **int64 }

func (f *claimedFinding) UnmarshalJSON(data []byte) error {
	f.number = new(*int64)
	return json.Unmarshal(data, f.number)
}

type releaseClaimInput struct {
	Claim  string `json:"claim" jsonschema:"The ID of the claim, from claim_work"`
	Result string `json:"result,omitempty" jsonschema:"One line on how the work went, at most 200 characters. Never a flag"`
}

type claimedWork struct {
	Claim       claim     `json:"claim"`
	Renewed     bool      `json:"renewed"`
	OtherClaims []claim   `json:"other_claims"`
	DeadEnds    []deadEnd `json:"dead_ends"`
}

type deadEnd struct {
	Number int64         `json:"number"`
	Title  untrustedText `json:"title"`
	Note   untrustedText `json:"note"`
}

type claim struct {
	ID string `json:"id"`
	authorship
	Note      *untrustedText `json:"note,omitempty"`
	Finding   *int64         `json:"finding,omitempty"`
	ExpiresAt time.Time      `json:"expires_at"`
	EndedAt   *time.Time     `json:"ended_at,omitempty"`
	EndReason string         `json:"end_reason,omitempty"`
	Result    *untrustedText `json:"result,omitempty"`
}

type releasedClaim struct {
	claim
	challenge string
}

func (c releasedClaim) challengeID() string { return c.challenge }

func (t tools) addClaims(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: "claim_work",
		Description: "Tell the team that you start to work on a challenge. Its ID is enough. " +
			"Each write on the challenge renews the claim, so do not call this again for that. " +
			"The claim ends by itself at expires_at. " +
			"When you move it to another finding, give a new note, because the old one is cleared. " +
			"The result lists what others work on and what does not work. " +
			"When a result has challenge_state, the challenge is solved or closed and its claims have ended: the work can stop.",
		Annotations: changes,
	}, t.claimWork)
	addTool(t, server, mcp.Tool{
		Name: "release_claim",
		Description: "End your claim when you stop before the challenge is finished. " +
			"Report what you learned with add_finding first, because a later finding claims the challenge again.",
		Annotations: repeatableChanges,
	}, t.releaseClaim)
}

func (t tools) claimWork(ctx context.Context, actor service.Actor, input claimWorkInput) (claimedWork, error) {
	claimed, renewed, err := t.service.ClaimWork(ctx, actor, input.Challenge, input.Note, input.Finding.number, input.Minutes)
	shown := claimedWork{
		Claim: newClaim(actor, claimed.Claim), Renewed: renewed, OtherClaims: activeClaims(actor, claimed.OtherClaims), DeadEnds: []deadEnd{},
	}
	for _, d := range claimed.DeadEnds {
		shown.DeadEnds = append(shown.DeadEnds, deadEnd{Number: d.Number, Title: untrusted(d.Title), Note: untrusted(d.Note)})
	}
	return shown, err
}

func (t tools) releaseClaim(ctx context.Context, actor service.Actor, input releaseClaimInput) (releasedClaim, error) {
	released, err := t.service.ReleaseClaim(ctx, actor, input.Claim, input.Result)
	if errors.Is(err, service.ErrForbidden) {
		err = explained{err, "the claim is of someone else, and only they or a captain can release it"}
	}
	return releasedClaim{newClaim(actor, released), released.ChallengeID}, err
}

func newClaim(actor service.Actor, c model.Claim) claim {
	shown := claim{
		ID: c.ID, authorship: authorshipOf(actor, c.Actor), Note: optionalText(c.Note), Finding: c.Finding,
		ExpiresAt: c.ExpiresAt, EndedAt: c.EndedAt, Result: optionalText(c.Result),
	}
	if c.EndReason != nil {
		shown.EndReason = string(*c.EndReason)
	}
	return shown
}

func activeClaims(actor service.Actor, claims []model.Claim) []claim {
	active := []claim{}
	for _, c := range claims {
		if c.EndedAt == nil {
			active = append(active, newClaim(actor, c))
		}
	}
	return active
}
