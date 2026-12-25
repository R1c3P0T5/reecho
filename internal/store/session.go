package store

import (
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func (t *Tx) DeleteSessions(userID string) error {
	return t.exec("DELETE FROM sessions WHERE user_id = ?", userID)
}

func (t *Tx) DeleteOtherSessions(userID string, keptTokenHash []byte) error {
	return t.exec("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", userID, keptTokenHash)
}

// CreateSession takes the browser, system and address of the session, and makes the rest.
func (t *Tx) CreateSession(tokenHash []byte, userID string, session model.Session, expiresAt time.Time) error {
	return t.exec(`INSERT INTO sessions
		(token_hash, id, user_id, browser, system, address, created_at, last_used_at, expires_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		tokenHash, newID(), userID, session.Browser, session.System, session.Address,
		t.now.Unix(), t.now.Unix(), expiresAt.Unix())
}

// UserBySession also returns the last use of the session, nil when none is recorded.
func (t *Tx) UserBySession(tokenHash []byte, now time.Time) (user model.User, lastUsed *time.Time, err error) {
	var lastUsedAt *int64
	err = t.row(`SELECT u.id, u.name, u.is_admin, u.password_change_required, s.last_used_at
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = ? AND s.expires_at > ?`, tokenHash, now.Unix()).
		Scan(&user.ID, &user.Name, &user.IsAdmin, &user.PasswordChangeRequired, &lastUsedAt)
	return user, utc(lastUsedAt), err
}

// SetSessionUsed changes nothing when a use within the interval is recorded or the session has ended.
func (t *Tx) SetSessionUsed(tokenHash []byte, interval time.Duration) error {
	return t.exec(`UPDATE sessions SET last_used_at = ?
		WHERE token_hash = ? AND (last_used_at IS NULL OR last_used_at <= ?)`,
		t.now.Unix(), tokenHash, t.now.Add(-interval).Unix())
}

func (t *Tx) DeleteSession(tokenHash []byte) error {
	return t.execOne("DELETE FROM sessions WHERE token_hash = ?", tokenHash)
}

func (t *Tx) DeleteExpiredSessions(now time.Time) error {
	return t.exec("DELETE FROM sessions WHERE expires_at <= ?", now.Unix())
}
