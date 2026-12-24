package store

import "github.com/R1c3P0T5/reecho/internal/model"

func (t *Tx) HasUsers() (bool, error) {
	var found bool
	err := t.row("SELECT EXISTS (SELECT 1 FROM users)").Scan(&found)
	return found, err
}

func (t *Tx) CreateUser(user model.User, passwordHash string) (id int64, err error) {
	err = t.row(`INSERT INTO users (name, password_hash, password_change_required, is_admin)
		VALUES (?, ?, ?, ?) RETURNING id`,
		user.Name, passwordHash, user.PasswordChangeRequired, user.IsAdmin).Scan(&id)
	return id, err
}

func (t *Tx) UserByName(name string) (user model.User, passwordHash string, err error) {
	err = t.row(`SELECT id, name, is_admin, password_change_required, password_hash
		FROM users WHERE name = ?`, name).
		Scan(&user.ID, &user.Name, &user.IsAdmin, &user.PasswordChangeRequired, &passwordHash)
	return user, passwordHash, err
}

func (t *Tx) PasswordHash(userID int64) (passwordHash string, err error) {
	err = t.row("SELECT password_hash FROM users WHERE id = ?", userID).Scan(&passwordHash)
	return passwordHash, err
}

func (t *Tx) SetPassword(userID int64, passwordHash string, changeRequired bool) error {
	return t.exec("UPDATE users SET password_hash = ?, password_change_required = ? WHERE id = ?",
		passwordHash, changeRequired, userID)
}
