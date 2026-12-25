package service

import (
	"maps"
	"sync"
)

const (
	maxPositionedAgents     = 1000
	maxPositionedChallenges = 200
)

// eventPositions holds the seq up to which each agent has received the events of each challenge.
// It is only in memory, because it decides what to point out and never what an agent can read.
type eventPositions struct {
	mu     sync.Mutex
	agents map[string]*agentPositions
	// uses orders the agents by their last use.
	uses int64
}

type agentPositions struct {
	lastUse    int64
	challenges map[string]int64
}

func (p *eventPositions) of(agentID, challengeID string) (seq int64, known bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if agent := p.agents[agentID]; agent != nil {
		seq, known = agent.challenges[challengeID]
	}
	return seq, known
}

// advance records that the agent received the events of the challenge after since, up to until.
// It changes nothing when the agent lacks earlier events.
func (p *eventPositions) advance(agentID, challengeID string, since, until int64) {
	p.mu.Lock()
	defer p.mu.Unlock()
	agent := p.use(agentID)
	position, known := agent.challenges[challengeID]
	if known && (since > position || until <= position) {
		return
	}
	if !known && len(agent.challenges) >= maxPositionedChallenges {
		delete(agent.challenges, keyOfLowest(maps.All(agent.challenges)))
	}
	agent.challenges[challengeID] = until
}

// advanceAll is advance for every challenge that has a position.
func (p *eventPositions) advanceAll(agentID string, since, until int64) {
	p.mu.Lock()
	defer p.mu.Unlock()
	for challengeID, position := range p.use(agentID).challenges {
		if since <= position {
			p.agents[agentID].challenges[challengeID] = max(position, until)
		}
	}
}

func (p *eventPositions) forget(agentIDs []string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	for _, id := range agentIDs {
		delete(p.agents, id)
	}
}

func (p *eventPositions) use(agentID string) *agentPositions {
	agent := p.agents[agentID]
	if agent == nil {
		if len(p.agents) >= maxPositionedAgents {
			delete(p.agents, keyOfLowest(func(yield func(string, int64) bool) {
				for id, a := range p.agents {
					if !yield(id, a.lastUse) {
						return
					}
				}
			}))
		}
		if p.agents == nil {
			p.agents = map[string]*agentPositions{}
		}
		agent = &agentPositions{challenges: map[string]int64{}}
		p.agents[agentID] = agent
	}
	p.uses++
	agent.lastUse = p.uses
	return agent
}

func keyOfLowest(values func(func(string, int64) bool)) (lowest string) {
	var least int64
	for key, value := range values {
		if lowest == "" || value < least {
			lowest, least = key, value
		}
	}
	return lowest
}
