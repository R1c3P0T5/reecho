package store

func (t *Tx) DeleteSessions(userID int64) error {
	return t.exec("DELETE FROM sessions WHERE user_id = ?", userID)
}
