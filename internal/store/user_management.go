package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// UserSummaries leaves the teams to TeamsOfUsers.
func (t *Tx) UserSummaries() ([]model.UserSummary, error) {
	// A signup logs in without an event of its own.
	return list(t, scanUserSummary, `SELECT u.id, u.name, u.is_admin, u.disabled, u.picture_sha256, i.id, i.name, c.at,
			(SELECT max(l.at) FROM system_events l WHERE l.subject_id = u.id
				AND (l.type = 'logged_in' OR l.type = 'account_created' AND l.invited_by IS NOT NULL))
		FROM users u
		LEFT JOIN system_events c ON c.subject_id = u.id AND c.type = 'account_created'
		LEFT JOIN users i ON i.id = c.invited_by
		ORDER BY u.name`)
}

func scanUserSummary(row scanner, u *model.UserSummary) error {
	var inviterID, inviterName *string
	var createdAt, lastLoginAt *int64
	err := row.Scan(&u.ID, &u.Name, &u.IsAdmin, &u.Disabled, &u.Picture, &inviterID, &inviterName, &createdAt, &lastLoginAt)
	u.InvitedBy = identity(inviterID, inviterName)
	u.CreatedAt, u.LastLoginAt = utc(createdAt), utc(lastLoginAt)
	u.Teams, u.OnlyCaptainOf = []string{}, []string{}
	return err
}

type TeamOfUser struct {
	UserID, TeamName string
	// OnlyCaptain is true when no other enabled account is a captain of the team.
	OnlyCaptain bool
}

func (t *Tx) TeamsOfUsers() ([]TeamOfUser, error) {
	return list(t, func(row scanner, m *TeamOfUser) error {
		return row.Scan(&m.UserID, &m.TeamName, &m.OnlyCaptain)
	}, `SELECT m.user_id, t.name, m.role = 'captain' AND NOT EXISTS (
			SELECT 1 FROM memberships o JOIN users u ON u.id = o.user_id
			WHERE o.team_id = m.team_id AND o.user_id <> m.user_id AND o.role = 'captain' AND u.disabled = 0)
		FROM memberships m JOIN teams t ON t.id = m.team_id AND t.deleted_at IS NULL
		ORDER BY t.name COLLATE NOCASE, t.id`)
}

func (t *Tx) SetUserDisabled(userID string, disabled bool) error {
	return t.exec("UPDATE users SET disabled = ? WHERE id = ?", disabled, userID)
}

func (t *Tx) SetAdministrator(userID string, isAdmin bool) error {
	return t.exec("UPDATE users SET is_admin = ? WHERE id = ?", isAdmin, userID)
}

func (t *Tx) HasEnabledAdministrator() (found bool, err error) {
	err = t.row("SELECT EXISTS (SELECT 1 FROM users WHERE is_admin = 1 AND disabled = 0)").Scan(&found)
	return found, err
}

// SetResetLink replaces the link of the user.
func (t *Tx) SetResetLink(userID, createdBy string, tokenHash []byte, expiresAt time.Time) error {
	return t.exec(`INSERT OR REPLACE INTO password_reset_links (user_id, token_hash, created_by, expires_at)
		VALUES (?, ?, ?, ?)`, userID, tokenHash, createdBy, expiresAt.Unix())
}

// UserByResetLink finds nothing for an expired link and for a disabled account.
func (t *Tx) UserByResetLink(tokenHash []byte) (user model.User, expiresAt time.Time, err error) {
	var expires int64
	err = t.row(`SELECT u.id, u.name, l.expires_at
		FROM password_reset_links l JOIN users u ON u.id = l.user_id
		WHERE l.token_hash = ? AND l.expires_at > ? AND u.disabled = 0`, tokenHash, t.now.Unix()).
		Scan(&user.ID, &user.Name, &expires)
	return user, time.Unix(expires, 0).UTC(), err
}

func (t *Tx) DeleteResetLink(userID string) error {
	return t.exec("DELETE FROM password_reset_links WHERE user_id = ?", userID)
}

func (t *Tx) DeleteResetLinksCreatedBy(userID string) error {
	return t.exec("DELETE FROM password_reset_links WHERE created_by = ?", userID)
}
