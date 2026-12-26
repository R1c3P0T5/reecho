package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// ClaimedCompetitions returns the competitions of the team with a claim of the user or of a client of theirs.
func (t *Tx) ClaimedCompetitions(teamID, userID string) (map[string]bool, error) {
	ids, err := list(t, scanString, `SELECT DISTINCT h.competition_id
		FROM claims cl JOIN challenges h ON h.id = cl.challenge_id JOIN competitions c ON c.id = h.competition_id
		WHERE cl.user_id = ? AND c.team_id = ? AND c.deleted_at IS NULL`, userID, teamID)
	claimed := make(map[string]bool, len(ids))
	for _, id := range ids {
		claimed[id] = true
	}
	return claimed, err
}

// SolvedChallenges returns the solved challenges of the team, the latest first, and the competition of each.
// The challenges hold what a list of them and the solver need, and no more.
func (t *Tx) SolvedChallenges(teamID string) ([]model.BoardChallenge, map[string]string, error) {
	competitions := map[string]string{}
	challenges, err := list(t, func(row scanner, h *model.BoardChallenge) error {
		var competitionID string
		var stateSince int64
		err := row.Scan(&h.ID, &competitionID, &h.Name, &h.Category, &h.Points, &stateSince)
		h.State, h.StateSince = model.StateSolved, time.Unix(stateSince, 0).UTC()
		competitions[h.ID] = competitionID
		return err
	}, `SELECT h.id, h.competition_id, h.name, h.category, h.points, h.state_since
		FROM competitions c JOIN challenges h ON h.competition_id = c.id AND h.state = 'solved'
		WHERE c.team_id = ? AND c.deleted_at IS NULL
		ORDER BY h.state_since DESC, h.id`, teamID)
	return challenges, competitions, err
}
