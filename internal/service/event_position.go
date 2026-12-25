package service

import (
	"maps"
	"sync"
)

const (
	maxPositionedClients    = 1000
	maxPositionedChallenges = 200
)

// eventPositions holds the seq up to which each client has received the events of each challenge.
// It is only in memory, because it decides what to point out and never what a client can read.
type eventPositions struct {
	mu      sync.Mutex
	clients map[string]*clientPositions
	// uses orders the clients by their last use.
	uses int64
}

type clientPositions struct {
	lastUse    int64
	challenges map[string]int64
}

func (p *eventPositions) of(clientID, challengeID string) (seq int64, known bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if client := p.clients[clientID]; client != nil {
		seq, known = client.challenges[challengeID]
	}
	return seq, known
}

// advance records that the client received the events of the challenge after since, up to until.
// It changes nothing when the client lacks earlier events.
func (p *eventPositions) advance(clientID, challengeID string, since, until int64) {
	p.mu.Lock()
	defer p.mu.Unlock()
	client := p.use(clientID)
	position, known := client.challenges[challengeID]
	if known && (since > position || until <= position) {
		return
	}
	if !known && len(client.challenges) >= maxPositionedChallenges {
		delete(client.challenges, keyOfLowest(maps.All(client.challenges)))
	}
	client.challenges[challengeID] = until
}

// advanceAll is advance for every challenge that has a position.
func (p *eventPositions) advanceAll(clientID string, since, until int64) {
	p.mu.Lock()
	defer p.mu.Unlock()
	for challengeID, position := range p.use(clientID).challenges {
		if since <= position {
			p.clients[clientID].challenges[challengeID] = max(position, until)
		}
	}
}

func (p *eventPositions) forget(clientIDs []string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	for _, id := range clientIDs {
		delete(p.clients, id)
	}
}

func (p *eventPositions) use(clientID string) *clientPositions {
	client := p.clients[clientID]
	if client == nil {
		if len(p.clients) >= maxPositionedClients {
			delete(p.clients, keyOfLowest(func(yield func(string, int64) bool) {
				for id, a := range p.clients {
					if !yield(id, a.lastUse) {
						return
					}
				}
			}))
		}
		if p.clients == nil {
			p.clients = map[string]*clientPositions{}
		}
		client = &clientPositions{challenges: map[string]int64{}}
		p.clients[clientID] = client
	}
	p.uses++
	client.lastUse = p.uses
	return client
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
