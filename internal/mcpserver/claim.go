package mcpserver

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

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
