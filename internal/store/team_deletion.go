package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// A deleted team stays until it is purged. Queries that do not ask for the role of a user in a team filter with these.
const (
	liveTeams     = "(SELECT id FROM teams WHERE deleted_at IS NULL)"
	selectDeleted = `SELECT t.id, t.deleted_handle, t.name, u.id, u.name, t.deleted_at
		FROM teams t JOIN users u ON u.id = t.deleted_by `
)

// DeleteTeam frees the handle. '~' is in no handle that a team can choose.
func (t *Tx) DeleteTeam(teamID, userID string) error {
	return t.execOne(`UPDATE teams SET deleted_at = ?, deleted_by = ?, deleted_handle = handle, handle = '~' || id
		WHERE id = ? AND deleted_at IS NULL`, t.now.Unix(), userID, teamID)
}

func (t *Tx) RestoreTeam(teamID, handle string) error {
	return t.execOne(`UPDATE teams SET deleted_at = NULL, deleted_by = NULL, deleted_handle = NULL, handle = ?
		WHERE id = ?`, handle, teamID)
}

// DeletedTeam finds a team that was deleted after the time.
func (t *Tx) DeletedTeam(teamID string, after time.Time) (team model.DeletedTeam, err error) {
	err = scanDeletedTeam(t.row(selectDeleted+"WHERE t.id = ? AND t.deleted_at > ?", teamID, after.Unix()), &team)
	return team, err
}

// DeletedTeams returns those of the captain that were deleted after the time, the latest first.
func (t *Tx) DeletedTeams(userID string, after time.Time) ([]model.DeletedTeam, error) {
	return list(t, scanDeletedTeam, selectDeleted+`JOIN memberships m ON m.team_id = t.id
		WHERE m.user_id = ? AND m.role = 'captain' AND t.deleted_at > ? ORDER BY t.deleted_at DESC, t.id`,
		userID, after.Unix())
}

// DeletedTeamRole returns the role that the user had when the team was deleted.
func (t *Tx) DeletedTeamRole(teamID, userID string) (role model.Role, err error) {
	err = t.row(`SELECT m.role FROM memberships m JOIN teams t ON t.id = m.team_id
		WHERE m.team_id = ? AND m.user_id = ? AND t.deleted_at IS NOT NULL`, teamID, userID).Scan(&role)
	return role, err
}

// TeamDeletedBy finds a team that was deleted at the time or before it.
func (t *Tx) TeamDeletedBy(teamID string, at time.Time) (team model.DeletedTeam, err error) {
	err = scanDeletedTeam(t.row(selectDeleted+"WHERE t.id = ? AND t.deleted_at <= ?", teamID, at.Unix()), &team)
	return team, err
}

// TeamsDeletedBy returns the teams that were deleted at the time or before it.
func (t *Tx) TeamsDeletedBy(at time.Time) ([]model.DeletedTeam, error) {
	return list(t, scanDeletedTeam, selectDeleted+"WHERE t.deleted_at <= ?", at.Unix())
}

// PurgeTeam removes everything of the team. Accounts stay.
func (t *Tx) PurgeTeam(teamID string) error {
	err := t.releaseContent("h.competition_id IN (SELECT id FROM competitions WHERE team_id = ?)", teamID)
	if err != nil {
		return err
	}
	tokens, err := list(t, scanString, "SELECT id FROM agents WHERE team_id = ?", teamID)
	if err != nil {
		return err
	}
	t.revokedAPITokens = append(t.revokedAPITokens, tokens...)
	// Left to the cascade, the deletion of each event scans all notifications.
	if err := t.exec("DELETE FROM notifications WHERE team_id = ?", teamID); err != nil {
		return err
	}
	return t.exec("DELETE FROM teams WHERE id = ?", teamID)
}

func scanDeletedTeam(row scanner, team *model.DeletedTeam) error {
	var deletedAt int64
	err := row.Scan(&team.ID, &team.Handle, &team.Name, &team.DeletedBy.ID, &team.DeletedBy.Name, &deletedAt)
	team.DeletedAt = time.Unix(deletedAt, 0).UTC()
	return err
}
