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

func (t *Tx) Profile(userID string) (profile model.Profile, err error) {
	var links, specialties []byte
	err = t.row("SELECT links, specialties, bio, discord FROM users WHERE id = ?", userID).
		Scan(&links, &specialties, &profile.Bio, &profile.Discord)
	if err != nil {
		return model.Profile{}, err
	}
	err = decodeProfile(&profile, links, specialties)
	return profile, err
}

func decodeProfile(profile *model.Profile, links, specialties []byte) error {
	if err := json.Unmarshal(links, &profile.Links); err != nil {
		return err
	}
	return json.Unmarshal(specialties, &profile.Specialties)
}

func (t *Tx) SetProfile(userID string, profile model.Profile) error {
	links, err := json.Marshal(profile.Links)
	if err != nil {
		return err
	}
	specialties, err := json.Marshal(profile.Specialties)
	if err != nil {
		return err
	}
	return t.exec("UPDATE users SET links = ?, specialties = ?, bio = ?, discord = ? WHERE id = ?",
		string(links), string(specialties), profile.Bio, profile.Discord, userID)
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
