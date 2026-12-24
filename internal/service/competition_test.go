package service

import (
	"errors"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func TestCompetitionTimes(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	start := time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	for name, end := range map[string]time.Time{
		"end at the start":               start,
		"end later in the same second":   start.Add(time.Millisecond),
		"end that JSON cannot represent": time.Date(9999, 12, 31, 23, 0, 0, 0, time.FixedZone("", -2*60*60)),
	} {
		_, err := s.CreateCompetition(t.Context(), captain, model.Competition{
			TeamID: teamID, Name: "CTF", StartsAt: &start, EndsAt: &end,
		})
		if !errors.Is(err, ErrInvalidTimes) {
			t.Errorf("%s got %v", name, err)
		}
	}
}
