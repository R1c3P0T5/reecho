package service

import "time"

// Keeps most requests from waiting for the write lock.
const useRecordInterval = time.Minute

func needsUseRecord(lastUsed *time.Time, now time.Time) bool {
	return lastUsed == nil || now.Sub(*lastUsed) >= useRecordInterval
}
