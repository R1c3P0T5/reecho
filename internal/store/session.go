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

func (t *Tx) CreateSession(tokenHash []byte, userID string, expiresAt time.Time) error {
	return t.exec("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
		tokenHash, userID, expiresAt.Unix())
}

func (t *Tx) UserBySession(tokenHash []byte, now time.Time) (user model.User, err error) {
	err = t.row(`SELECT u.id, u.name, u.is_admin, u.password_change_required
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = ? AND s.expires_at > ?`, tokenHash, now.Unix()).
		Scan(&user.ID, &user.Name, &user.IsAdmin, &user.PasswordChangeRequired)
	return user, err
}

func (t *Tx) DeleteSession(tokenHash []byte) error {
	return t.execOne("DELETE FROM sessions WHERE token_hash = ?", tokenHash)
}

func (t *Tx) DeleteExpiredSessions(now time.Time) error {
	return t.exec("DELETE FROM sessions WHERE expires_at <= ?", now.Unix())
}
