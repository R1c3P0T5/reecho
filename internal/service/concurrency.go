package service

import "sync"

// concurrencyLimiter counts what each user, client or team has in progress.
type concurrencyLimiter struct {
	mutex sync.Mutex
	byID  map[string]int
}

func (l *concurrencyLimiter) acquire(id string, limit int) bool {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	if l.byID[id] >= limit {
		return false
	}
	if l.byID == nil {
		l.byID = map[string]int{}
	}
	l.byID[id]++
	return true
}

func (l *concurrencyLimiter) release(id string) {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	if l.byID[id]--; l.byID[id] == 0 {
		delete(l.byID, id)
	}
}
