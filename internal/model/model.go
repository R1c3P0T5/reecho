package model

type User struct {
	ID                     int64  `json:"id"`
	Name                   string `json:"name"`
	IsAdmin                bool   `json:"is_admin"`
	PasswordChangeRequired bool   `json:"password_change_required"`
}
