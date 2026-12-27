package store

import (
	"database/sql"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const selectMembers = `SELECT u.id, u.name, u.links, u.specialties, u.bio, u.discord, u.picture_sha256,
	m.role, inviter.id, inviter.name
	FROM memberships m JOIN users u ON u.id = m.user_id LEFT JOIN users inviter ON inviter.id = m.invited_by `

func (t *Tx) CreateTeam(team model.Team) (id string, err error) {
	id = newID()
	return id, t.exec("INSERT INTO teams (id, handle, name) VALUES (?, ?, ?)", id, team.Handle, team.Name)
}

func (t *Tx) UpdateTeam(team model.Team) error {
	return t.exec("UPDATE teams SET handle = ?, name = ?, claim_minutes = ? WHERE id = ?",
		team.Handle, team.Name, team.ClaimMinutes, team.ID)
}

func (t *Tx) TeamByHandle(handle string) (teamID string, err error) {
	err = t.row("SELECT id FROM teams WHERE handle = ?", handle).Scan(&teamID)
	return teamID, err
}

func (t *Tx) Team(teamID string) (team model.Team, err error) {
	err = t.row("SELECT id, handle, name, claim_minutes FROM teams WHERE id = ?", teamID).
		Scan(&team.ID, &team.Handle, &team.Name, &team.ClaimMinutes)
	if err != nil {
		return model.Team{}, err
	}
	team.Members, err = list(t, scanMember,
		selectMembers+"WHERE m.team_id = ? ORDER BY m.role = 'captain' DESC, u.name", teamID)
	return team, err
}

func scanMember(row scanner, member *model.Member) error {
	var inviterID, inviterName sql.NullString
	var links, specialties []byte
	if err := row.Scan(
		&member.ID, &member.Name, &links, &specialties, &member.Bio, &member.Discord, &member.Picture,
		&member.Role, &inviterID, &inviterName,
	); err != nil {
		return err
	}
	if inviterID.Valid {
		member.InvitedBy = &model.UserIdentity{ID: inviterID.String, Name: inviterName.String}
	}
	return decodeProfile(&member.Profile, links, specialties)
}

func (t *Tx) ClaimMinutes(teamID string) (minutes int64, err error) {
	err = t.row("SELECT claim_minutes FROM teams WHERE id = ?", teamID).Scan(&minutes)
	return minutes, err
}

func (t *Tx) TeamName(teamID string) (name string, err error) {
	err = t.row("SELECT name FROM teams WHERE id = ?", teamID).Scan(&name)
	return name, err
}

func (t *Tx) Memberships(userID string) ([]model.Membership, error) {
	return list(t, func(row scanner, membership *model.Membership) error {
		return row.Scan(&membership.TeamID, &membership.TeamHandle, &membership.TeamName, &membership.Role)
	}, `SELECT t.id, t.handle, t.name, m.role
		FROM memberships m JOIN teams t ON t.id = m.team_id
		WHERE m.user_id = ? AND t.deleted_at IS NULL ORDER BY t.name COLLATE NOCASE, t.id`, userID)
}

// AddMember takes nil as the inviter of the creator of the team.
func (t *Tx) AddMember(teamID, userID string, role model.Role, invitedBy *string) error {
	return t.exec("INSERT INTO memberships (team_id, user_id, role, invited_by) VALUES (?, ?, ?, ?)",
		teamID, userID, role, invitedBy)
}

func (t *Tx) MemberRole(teamID, userID string) (role model.Role, err error) {
	err = t.row("SELECT role FROM memberships WHERE team_id = ? AND user_id = ? AND team_id IN "+liveTeams,
		teamID, userID).Scan(&role)
	return role, err
}

func (t *Tx) Member(teamID, userID string) (member model.Member, err error) {
	err = scanMember(t.row(selectMembers+"WHERE m.team_id = ? AND m.user_id = ?", teamID, userID), &member)
	return member, err
}

func (t *Tx) MemberIDs(teamID string) ([]string, error) {
	return list(t, func(row scanner, userID *string) error { return row.Scan(userID) },
		"SELECT user_id FROM memberships WHERE team_id = ?", teamID)
}

func (t *Tx) SetMemberRole(teamID, userID string, role model.Role) error {
	return t.execOne("UPDATE memberships SET role = ? WHERE team_id = ? AND user_id = ?", role, teamID, userID)
}

func (t *Tx) RemoveMember(teamID, userID string) error {
	return t.execOne("DELETE FROM memberships WHERE team_id = ? AND user_id = ?", teamID, userID)
}

// HasCaptain ignores disabled accounts.
func (t *Tx) HasCaptain(teamID string) (bool, error) {
	var found bool
	err := t.row(`SELECT EXISTS (SELECT 1 FROM memberships m JOIN users u ON u.id = m.user_id
		WHERE m.team_id = ? AND m.role = 'captain' AND u.disabled = 0)`, teamID).
		Scan(&found)
	return found, err
}
