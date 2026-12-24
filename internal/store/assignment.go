package store

import (
	"github.com/R1c3P0T5/reecho/internal/model"
)

func (t *Tx) AddAssignee(challengeID, userID string) error {
	return t.exec("INSERT INTO assignments (challenge_id, user_id) VALUES (?, ?)", challengeID, userID)
}

func (t *Tx) RemoveAssignee(challengeID, userID string) error {
	return t.exec("DELETE FROM assignments WHERE challenge_id = ? AND user_id = ?", challengeID, userID)
}

// AssignedChallenges sets only the IDs of the challenge, its competition and its team.
func (t *Tx) AssignedChallenges(teamID, userID string) ([]model.Challenge, error) {
	return list(t, func(row scanner, challenge *model.Challenge) error {
		return row.Scan(&challenge.ID, &challenge.CompetitionID, &challenge.TeamID)
	}, `SELECT h.id, h.competition_id, c.team_id
		FROM assignments a
		JOIN challenges h ON h.id = a.challenge_id
		JOIN competitions c ON c.id = h.competition_id
		WHERE a.user_id = ? AND c.team_id = ? ORDER BY h.name COLLATE NOCASE, h.id`, userID, teamID)
}
