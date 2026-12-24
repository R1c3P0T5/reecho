package store

import (
	"database/sql"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func (t *Tx) CreateTeam(name string) (id int64, err error) {
	err = t.row("INSERT INTO teams (name) VALUES (?) RETURNING id", name).Scan(&id)
	return id, err
}

func (t *Tx) RenameTeam(teamID int64, name string) error {
	return t.exec("UPDATE teams SET name = ? WHERE id = ?", name, teamID)
}

func (t *Tx) Team(teamID int64) (model.Team, error) {
	name, err := t.TeamName(teamID)
	if err != nil {
		return model.Team{}, err
	}
	members, err := list(t, scanMember, `SELECT u.id, u.name, m.role, inviter.id, inviter.name
		FROM memberships m JOIN users u ON u.id = m.user_id LEFT JOIN users inviter ON inviter.id = m.invited_by
		WHERE m.team_id = ? ORDER BY m.role = 'captain' DESC, u.name`, teamID)
	return model.Team{ID: teamID, Name: name, Members: members}, err
}

func scanMember(row scanner, member *model.Member) error {
	var inviterID sql.NullInt64
	var inviterName sql.NullString
	err := row.Scan(&member.ID, &member.Name, &member.Role, &inviterID, &inviterName)
	if inviterID.Valid {
		member.InvitedBy = &model.UserIdentity{ID: inviterID.Int64, Name: inviterName.String}
	}
	return err
}

func (t *Tx) TeamName(teamID int64) (name string, err error) {
	err = t.row("SELECT name FROM teams WHERE id = ?", teamID).Scan(&name)
	return name, err
}

func (t *Tx) Memberships(userID int64) ([]model.Membership, error) {
	return list(t, func(row scanner, membership *model.Membership) error {
		return row.Scan(&membership.TeamID, &membership.TeamName, &membership.Role)
	}, `SELECT t.id, t.name, m.role
		FROM memberships m JOIN teams t ON t.id = m.team_id
		WHERE m.user_id = ? ORDER BY t.name COLLATE NOCASE, t.id`, userID)
}

// AddMember takes nil as the inviter of the creator of the team.
func (t *Tx) AddMember(teamID, userID int64, role model.Role, invitedBy *int64) error {
	return t.exec("INSERT INTO memberships (team_id, user_id, role, invited_by) VALUES (?, ?, ?, ?)",
		teamID, userID, role, invitedBy)
}

func (t *Tx) MemberRole(teamID, userID int64) (role model.Role, err error) {
	err = t.row("SELECT role FROM memberships WHERE team_id = ? AND user_id = ?", teamID, userID).Scan(&role)
	return role, err
}

func (t *Tx) SetMemberRole(teamID, userID int64, role model.Role) error {
	return t.execOne("UPDATE memberships SET role = ? WHERE team_id = ? AND user_id = ?", role, teamID, userID)
}

func (t *Tx) RemoveMember(teamID, userID int64) error {
	return t.execOne("DELETE FROM memberships WHERE team_id = ? AND user_id = ?", teamID, userID)
}

func (t *Tx) HasCaptain(teamID int64) (bool, error) {
	var found bool
	err := t.row("SELECT EXISTS (SELECT 1 FROM memberships WHERE team_id = ? AND role = 'captain')", teamID).
		Scan(&found)
	return found, err
}
