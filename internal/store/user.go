package store

import "github.com/R1c3P0T5/reecho/internal/model"

func (t *Tx) HasUsers() (bool, error) {
	var found bool
	err := t.row("SELECT EXISTS (SELECT 1 FROM users)").Scan(&found)
	return found, err
}

func (t *Tx) CreateUser(user model.User, passwordHash string) error {
	return t.exec(`INSERT INTO users (name, password_hash, password_change_required, is_admin)
		VALUES (?, ?, ?, ?)`, user.Name, passwordHash, user.PasswordChangeRequired, user.IsAdmin)
}
