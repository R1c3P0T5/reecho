package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// ClaimedChallenges returns the challenges of the team with a claim of the user or of a client of theirs, the one of the
// latest claim first, and the competition of each.
func (t *Tx) ClaimedChallenges(teamID, userID string) ([]model.MemberWork, map[string]string, error) {
	competitions := map[string]string{}
	challenges, err := list(t, func(row scanner, h *model.MemberWork) error {
		var competitionID string
		err := row.Scan(&h.ID, &competitionID, &h.Name, &h.Category)
		competitions[h.ID] = competitionID
		return err
	}, `SELECT h.id, h.competition_id, h.name, h.category
		FROM claims cl JOIN challenges h ON h.id = cl.challenge_id JOIN competitions c ON c.id = h.competition_id
		WHERE cl.user_id = ? AND c.team_id = ? AND c.deleted_at IS NULL
		GROUP BY h.id
		ORDER BY max(cl.started_at) DESC, h.id`, userID, teamID)
	return challenges, competitions, err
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
