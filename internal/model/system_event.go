package model

import "time"

type SystemEventType string

const (
	EventAccountCreated       SystemEventType = "account_created"
	EventLoggedIn             SystemEventType = "logged_in"
	EventLoginFailed          SystemEventType = "login_failed"
	EventLoggedOut            SystemEventType = "logged_out"
	EventPasswordChanged      SystemEventType = "password_changed"
	EventPasswordChangeFailed SystemEventType = "password_change_failed"
	EventPasswordReset        SystemEventType = "password_reset"
)

// SystemEvent belongs to no team.
type SystemEvent struct {
	ID        int64           `json:"id"`
	Type      SystemEventType `json:"type"`
	Actor     *UserIdentity   `json:"actor" doc:"Null for a command on the server and for a failed login without a session"`
	Subject   *UserIdentity   `json:"subject" doc:"The account that the event is about, null for a login with an unknown name"`
	InvitedBy *UserIdentity   `json:"invited_by" doc:"Null unless an invite created the account"`
	Address   *string         `json:"address" doc:"Of the client, null when unknown or cleared"`
	At        time.Time       `json:"at"`
}
