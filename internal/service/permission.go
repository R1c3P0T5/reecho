package service

import "errors"

var (
	ErrUnauthenticated        = errors.New("log in first")
	ErrPasswordChangeRequired = errors.New("change the password first")
	ErrForbidden              = errors.New("this account may not do that")
)

type action string

const (
	viewSelf          action = "view self"
	changeOwnPassword action = "change own password"
)

var permissions = map[action]struct{ beforePasswordChange bool }{
	viewSelf:          {beforePasswordChange: true},
	changeOwnPassword: {beforePasswordChange: true},
}

func authorize(actor Actor, act action) error {
	if actor.user.ID == 0 {
		return ErrUnauthenticated
	}
	permission, listed := permissions[act]
	if actor.user.PasswordChangeRequired && !permission.beforePasswordChange {
		return ErrPasswordChangeRequired
	}
	if !listed {
		return ErrForbidden
	}
	return nil
}
