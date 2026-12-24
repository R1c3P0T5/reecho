package service

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	agentTokenPrefix = "reecho_" //nolint:gosec // only the public part of a token

	maxAgentsOfMember = 20

	// Keeps most requests of an agent from waiting for the write lock.
	agentUseInterval = time.Minute
)

var (
	ErrInvalidAgentExpiry  = errors.New("the token must expire in the future, before the year 10000")
	ErrAgentLimitReached   = fmt.Errorf("a member can have at most %d active agents in a team", maxAgentsOfMember)
	ErrCompetitionNotFound = errors.New("the team has no such competition")
)

// CreateAgent returns the only copy of the token. The draft holds the team, name, limits and expiry.
func (s *Service) CreateAgent(
	ctx context.Context, actor Actor, draft model.Agent,
) (agent model.Agent, token string, err error) {
	token = agentTokenPrefix + newToken()
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, manageOwnAgents, draft.TeamID); err != nil {
			return err
		}
		draft.Owner, draft.CreatedAt = actor.author().User, tx.Now()
		if err := validateAgent(tx, &draft); err != nil {
			return err
		}
		count, err := tx.CountAgents(draft.TeamID, draft.Owner.ID)
		if err != nil {
			return err
		}
		if count >= maxAgentsOfMember {
			return ErrAgentLimitReached
		}
		id, err := tx.CreateAgent(hashToken(token), draft)
		if err != nil {
			return err
		}
		if agent, err = tx.Agent(id); err != nil {
			return err
		}
		return recordAgent(tx, actor, agent, model.EventAgentAdded, model.EventData{
			"agent": agent.ID, "name": agent.Name, "read_only": agent.ReadOnly, "expires_at": agent.ExpiresAt,
		})
	})
	return agent, token, err
}

func validateAgent(tx *store.Tx, agent *model.Agent) (err error) {
	if agent.Name, err = trimTitle(agent.Name); err != nil {
		return err
	}
	if agent.ExpiresAt != nil && (!agent.ExpiresAt.After(agent.CreatedAt) || !hasJSONYear(agent.ExpiresAt)) {
		return ErrInvalidAgentExpiry
	}
	if agent.CompetitionID == nil {
		return nil
	}
	competition, err := tx.Competition(*agent.CompetitionID)
	if errors.Is(err, store.ErrNotFound) || err == nil && competition.TeamID != agent.TeamID {
		return ErrCompetitionNotFound
	}
	return err
}

// Agents returns the agents of the actor, or of every member for a captain.
func (s *Service) Agents(ctx context.Context, actor Actor, teamID string) (agents []model.Agent, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		role, err := roleInTeam(tx, actor, teamID)
		if err != nil && !errors.Is(err, store.ErrNotFound) {
			return err
		}
		if err := authorize(actor, manageOwnAgents, role); err != nil {
			return err
		}
		agents, err = tx.Agents(teamID)
		if role != model.RoleCaptain {
			agents = slices.DeleteFunc(agents, func(a model.Agent) bool { return a.Owner.ID != actor.user.ID })
		}
		return err
	})
	return agents, err
}

// RevokeAgent succeeds and changes nothing when the agent is revoked already.
func (s *Service) RevokeAgent(ctx context.Context, actor Actor, agentID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		agent, err := tx.Agent(agentID)
		if errors.Is(err, store.ErrNotFound) {
			return authorize(actor, manageOwnAgents, noRole)
		}
		if err != nil {
			return err
		}
		act := manageAnyAgent
		if agent.Owner.ID == actor.user.ID {
			act = manageOwnAgents
		}
		if err := authorizeInTeam(tx, actor, act, agent.TeamID); err != nil || agent.Revoked {
			return err
		}
		return revokeAgent(tx, actor, agent)
	})
}

func revokeAgentsOfRemovedMember(tx *store.Tx, actor Actor, teamID, userID string) error {
	agents, err := tx.AgentsOfUser(userID)
	if err != nil {
		return err
	}
	agents = slices.DeleteFunc(agents, func(a model.Agent) bool { return a.TeamID != teamID })
	return revokeAgents(tx, actor, agents)
}

func revokeAgents(tx *store.Tx, actor Actor, agents []model.Agent) error {
	for _, agent := range agents {
		if err := revokeAgent(tx, actor, agent); err != nil {
			return err
		}
	}
	return nil
}

func revokeAgent(tx *store.Tx, actor Actor, agent model.Agent) error {
	if err := tx.RevokeAgent(agent.ID); err != nil {
		return err
	}
	if err := tx.EndClaimsOfAgent(agent.ID, model.ClaimLeft); err != nil {
		return err
	}
	return recordAgent(tx, actor, agent, model.EventAgentRevoked, model.EventData{
		"agent": agent.ID, "name": agent.Name, "owner": agent.Owner.ID,
	})
}

// AuthenticateAgent takes the address that the request comes from, or none.
func (s *Service) AuthenticateAgent(ctx context.Context, token, address string) (Actor, error) {
	actor := Actor{address: address}
	var now time.Time
	err := s.store.Read(ctx, func(tx *store.Tx) error {
		now = tx.Now()
		agent, err := tx.AgentByToken(hashToken(token))
		if err != nil {
			return err
		}
		actor.agent = &agent
		actor.user, err = tx.User(agent.Owner.ID)
		return err
	})
	if errors.Is(err, store.ErrNotFound) {
		return Actor{address: address}, nil
	}
	if err != nil {
		return Actor{}, err
	}
	if used := actor.agent.LastUsedAt; used != nil && now.Sub(*used) < agentUseInterval {
		return actor, nil
	}
	err = s.write(ctx, func(tx *store.Tx) error { return tx.SetAgentUsed(actor.agent.ID) })
	if err != nil && !errors.Is(err, context.Canceled) {
		log.Warn("agent", "record use of agent %s failed, %v", actor.agent.ID, err)
	}
	return actor, nil
}

func recordAgent(
	tx *store.Tx, actor Actor, agent model.Agent, change model.EventType, data model.EventData,
) error {
	return record(tx, actor, model.Event{
		TeamID: agent.TeamID, Type: change, CompetitionID: agent.CompetitionID, Data: data,
	})
}
