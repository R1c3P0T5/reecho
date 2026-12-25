package store

import (
	"slices"
	"sync"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// watchers hold a signal for each reader that waits for events of a team.
type watchers struct {
	mutex  sync.Mutex
	byTeam map[string][]chan struct{}
}

func newWatchers() watchers {
	return watchers{byTeam: map[string][]chan struct{}{}}
}

// WatchEvents signals after each commit that adds events to the team, and merges signals that the reader has not taken.
func (s *Store) WatchEvents(teamID string) (signal <-chan struct{}, stop func()) {
	added := make(chan struct{}, 1)
	w := &s.watchers
	w.mutex.Lock()
	defer w.mutex.Unlock()
	w.byTeam[teamID] = append(w.byTeam[teamID], added)
	return added, func() { w.remove(teamID, added) }
}

func (w *watchers) remove(teamID string, removed chan struct{}) {
	w.mutex.Lock()
	defer w.mutex.Unlock()
	kept := slices.DeleteFunc(w.byTeam[teamID], func(c chan struct{}) bool { return c == removed })
	if len(kept) == 0 {
		delete(w.byTeam, teamID)
		return
	}
	w.byTeam[teamID] = kept
}

func (w *watchers) signal(events []model.Event) {
	w.mutex.Lock()
	defer w.mutex.Unlock()
	for _, event := range events {
		for _, added := range w.byTeam[event.TeamID] {
			select {
			case added <- struct{}{}:
			default:
			}
		}
	}
}
