package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const selectInvites = `SELECT i.id, i.team_id, i.name, i.expires_at, i.uses_left, u.id, u.name
	FROM invites i JOIN users u ON u.id = i.created_by
	JOIN teams t ON t.id = i.team_id AND t.deleted_at IS NULL `

func (t *Tx) CreateInvite(tokenHash []byte, invite model.Invite) (id string, err error) {
	id = newID()
	return id, t.exec(`INSERT INTO invites (id, token_hash, team_id, created_by, name, expires_at, uses_left)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		id, tokenHash, invite.TeamID, invite.CreatedBy.ID, invite.Name, invite.ExpiresAt.Unix(), invite.UsesLeft)
}

func (t *Tx) Invites(teamID string, now time.Time) ([]model.Invite, error) {
	return list(t, scanInvite, selectInvites+
		"WHERE i.team_id = ? AND i.expires_at > ? ORDER BY i.expires_at, i.name COLLATE NOCASE, i.id", teamID, now.Unix())
}

// InviteByToken finds nothing while the account of the inviter is disabled.
func (t *Tx) InviteByToken(tokenHash []byte, now time.Time) (invite model.Invite, err error) {
	err = scanInvite(t.row(selectInvites+"WHERE i.token_hash = ? AND i.expires_at > ? AND u.disabled = 0", tokenHash, now.Unix()), &invite)
	return invite, err
}

func (t *Tx) Invite(inviteID string) (invite model.Invite, err error) {
	err = scanInvite(t.row(selectInvites+"WHERE i.id = ?", inviteID), &invite)
	return invite, err
}

func scanInvite(row scanner, invite *model.Invite) error {
	var expiresAt int64
	err := row.Scan(&invite.ID, &invite.TeamID, &invite.Name, &expiresAt, &invite.UsesLeft,
		&invite.CreatedBy.ID, &invite.CreatedBy.Name)
	invite.ExpiresAt = time.Unix(expiresAt, 0).UTC()
	return err
}

// UseInvite deletes the invite at its last use.
func (t *Tx) UseInvite(inviteID string) error {
	if err := t.exec("DELETE FROM invites WHERE id = ? AND uses_left = 1", inviteID); err != nil {
		return err
	}
	return t.exec("UPDATE invites SET uses_left = uses_left - 1 WHERE id = ?", inviteID)
}

func (t *Tx) DeleteInvite(inviteID string) error {
	return t.exec("DELETE FROM invites WHERE id = ?", inviteID)
}

func (t *Tx) DeleteExpiredInvites(now time.Time) error {
	return t.exec("DELETE FROM invites WHERE expires_at <= ?", now.Unix())
}
