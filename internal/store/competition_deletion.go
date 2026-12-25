package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// A deleted competition stays until it is purged, and so does every row below it.
const (
	liveCompetitions         = "(SELECT id FROM competitions WHERE deleted_at IS NULL AND team_id IN " + liveTeams + ")"
	selectDeletedCompetition = `SELECT c.id, c.deleted_handle, c.name, u.id, u.name, c.deleted_at
		FROM competitions c JOIN users u ON u.id = c.deleted_by `
)

// HasCompetition tells whether neither the competition nor its team is deleted.
func (t *Tx) HasCompetition(competitionID string) (has bool, err error) {
	err = t.row("SELECT ? IN "+liveCompetitions, competitionID).Scan(&has)
	return has, err
}

// DeleteCompetition frees the handle. '~' is in no handle that a team can choose.
func (t *Tx) DeleteCompetition(competitionID, userID string) error {
	return t.execOne(`UPDATE competitions SET deleted_at = ?, deleted_by = ?, deleted_handle = handle, handle = '~' || id
		WHERE id = ? AND deleted_at IS NULL`, t.now.Unix(), userID, competitionID)
}

func (t *Tx) RestoreCompetition(competitionID, handle string) error {
	return t.execOne(`UPDATE competitions SET deleted_at = NULL, deleted_by = NULL, deleted_handle = NULL, handle = ?
		WHERE id = ?`, handle, competitionID)
}

// DeletedCompetitionTeam returns the team of a competition that was deleted after the time.
func (t *Tx) DeletedCompetitionTeam(competitionID string, after time.Time) (teamID string, err error) {
	err = t.row("SELECT team_id FROM competitions WHERE id = ? AND deleted_at > ?", competitionID, after.Unix()).Scan(&teamID)
	return teamID, err
}

// DeletedCompetition finds a competition that was deleted, whenever that was.
func (t *Tx) DeletedCompetition(competitionID string) (competition model.DeletedCompetition, err error) {
	err = scanDeletedCompetition(
		t.row(selectDeletedCompetition+"WHERE c.id = ? AND c.deleted_at IS NOT NULL", competitionID), &competition)
	return competition, err
}

// DeletedCompetitions returns those of the team that were deleted after the time, the latest first.
func (t *Tx) DeletedCompetitions(teamID string, after time.Time) ([]model.DeletedCompetition, error) {
	return list(t, scanDeletedCompetition, selectDeletedCompetition+
		"WHERE c.team_id = ? AND c.deleted_at > ? ORDER BY c.deleted_at DESC, c.id", teamID, after.Unix())
}

// CompetitionsDeletedBy returns those that were deleted at the time or before it.
func (t *Tx) CompetitionsDeletedBy(at time.Time) ([]string, error) {
	return list(t, scanString, "SELECT id FROM competitions WHERE deleted_at <= ?", at.Unix())
}

// CompetitionDeletedBy returns the team of a competition that was deleted at the time or before it.
func (t *Tx) CompetitionDeletedBy(competitionID string, at time.Time) (teamID string, err error) {
	err = t.row("SELECT team_id FROM competitions WHERE id = ? AND deleted_at <= ?", competitionID, at.Unix()).Scan(&teamID)
	return teamID, err
}

// PurgeCompetition removes everything of the competition. Its events stay, and are no longer read.
func (t *Tx) PurgeCompetition(competitionID string) error {
	if err := t.releaseContent("h.competition_id = ?", competitionID); err != nil {
		return err
	}
	return t.exec("DELETE FROM competitions WHERE id = ?", competitionID)
}

func scanDeletedCompetition(row scanner, c *model.DeletedCompetition) error {
	return scanDeletedTeam(row, (*model.DeletedTeam)(c))
}
