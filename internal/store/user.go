package store

import (
	"encoding/json"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func (t *Tx) HasUsers() (bool, error) {
	var found bool
	err := t.row("SELECT EXISTS (SELECT 1 FROM users)").Scan(&found)
	return found, err
}

func (t *Tx) CreateUser(user model.User, passwordHash string) (id string, err error) {
	id = newID()
	return id, t.exec(`INSERT INTO users (id, name, password_hash, password_change_required, is_admin)
		VALUES (?, ?, ?, ?, ?)`, id, user.Name, passwordHash, user.PasswordChangeRequired, user.IsAdmin)
}

func (t *Tx) UserByName(name string) (user model.User, passwordHash string, err error) {
	err = t.row(`SELECT id, name, is_admin, password_change_required, disabled, password_hash
		FROM users WHERE name = ?`, name).
		Scan(&user.ID, &user.Name, &user.IsAdmin, &user.PasswordChangeRequired, &user.Disabled, &passwordHash)
	return user, passwordHash, err
}

func (t *Tx) UserName(userID string) (name string, err error) {
	err = t.row("SELECT name FROM users WHERE id = ?", userID).Scan(&name)
	return name, err
}

func (t *Tx) SetUserName(userID, name string) error {
	return t.exec("UPDATE users SET name = ? WHERE id = ?", name, userID)
}

func (t *Tx) Specialties(userID string) (specialties []model.Specialty, err error) {
	var encoded []byte
	if err := t.row("SELECT specialties FROM users WHERE id = ?", userID).Scan(&encoded); err != nil {
		return nil, err
	}
	err = json.Unmarshal(encoded, &specialties)
	return specialties, err
}

func (t *Tx) SetSpecialties(userID string, specialties []model.Specialty) error {
	encoded, err := json.Marshal(specialties)
	if err != nil {
		return err
	}
	return t.exec("UPDATE users SET specialties = ? WHERE id = ?", string(encoded), userID)
}

func (t *Tx) Profile(userID string) (profile model.Profile, err error) {
	var specialties []byte
	err = t.row("SELECT website, specialties FROM users WHERE id = ?", userID).Scan(&profile.Website, &specialties)
	if err != nil {
		return model.Profile{}, err
	}
	err = json.Unmarshal(specialties, &profile.Specialties)
	return profile, err
}

func (t *Tx) SetProfile(userID string, profile model.Profile) error {
	specialties, err := json.Marshal(profile.Specialties)
	if err != nil {
		return err
	}
	return t.exec("UPDATE users SET website = ?, specialties = ? WHERE id = ?",
		profile.Website, string(specialties), userID)
}

func (t *Tx) User(userID string) (user model.User, err error) {
	err = t.row("SELECT id, name, is_admin, password_change_required, disabled FROM users WHERE id = ?", userID).
		Scan(&user.ID, &user.Name, &user.IsAdmin, &user.PasswordChangeRequired, &user.Disabled)
	return user, err
}

func (t *Tx) PasswordHash(userID string) (passwordHash string, err error) {
	err = t.row("SELECT password_hash FROM users WHERE id = ?", userID).Scan(&passwordHash)
	return passwordHash, err
}

func (t *Tx) SetPassword(userID, passwordHash string, changeRequired bool) error {
	return t.exec("UPDATE users SET password_hash = ?, password_change_required = ? WHERE id = ?",
		passwordHash, changeRequired, userID)
}
