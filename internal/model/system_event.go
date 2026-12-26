package model

import "time"

type SystemEventType string

const (
	EventAccountCreated       SystemEventType = "account_created"
	EventLoggedIn             SystemEventType = "logged_in"
	EventLoginFailed          SystemEventType = "login_failed"
	EventLoginRefusedDisabled SystemEventType = "login_refused_disabled"
	EventLoggedOut            SystemEventType = "logged_out"
	EventSessionEnded         SystemEventType = "session_ended"
	EventPasswordChanged      SystemEventType = "password_changed"
	EventPasswordChangeFailed SystemEventType = "password_change_failed"
	EventPasswordReset        SystemEventType = "password_reset"
	EventNameChanged          SystemEventType = "name_changed"
	EventNameChangeFailed     SystemEventType = "name_change_failed"
	EventSpecialtiesChanged   SystemEventType = "specialties_changed"
	EventProfileChanged       SystemEventType = "profile_changed"
	EventTeamDeleted          SystemEventType = "team_deleted"
	EventTeamRestored         SystemEventType = "team_restored"
	EventTeamPurged           SystemEventType = "team_purged"
	EventAccountDisabled      SystemEventType = "account_disabled"
	EventAccountEnabled       SystemEventType = "account_enabled"
	EventAccountChangeFailed  SystemEventType = "account_change_failed"
	EventAdministratorAdded   SystemEventType = "administrator_added"
	EventAdministratorRemoved SystemEventType = "administrator_removed"
	EventAPITokensRevoked     SystemEventType = "api_tokens_revoked" //nolint:gosec // no credential
	EventResetLinkCreated     SystemEventType = "reset_link_created"
	EventPasswordResetByLink  SystemEventType = "password_reset_by_link"
	EventBackedUp             SystemEventType = "backed_up"
)

// SystemLogFilter names a group of system events.
type SystemLogFilter string

const (
	FilterFailedLogins   SystemLogFilter = "failed_logins"
	FilterAccountChanges SystemLogFilter = "account_changes"
	FilterTeamChanges    SystemLogFilter = "team_changes"
)

// SystemEvent is kept apart from the events of teams.
type SystemEvent struct {
	ID        int64           `json:"id"`
	Type      SystemEventType `json:"type"`
	Actor     *UserIdentity   `json:"actor" doc:"Null for a command on the server and for a failed login without a session"`
	Subject   *UserIdentity   `json:"subject" doc:"The account that the event is about, null for a login with an unknown name"`
	InvitedBy *UserIdentity   `json:"invited_by" doc:"Null unless an invite created the account"`
	Data      EventData       `json:"data" doc:"What the type needs besides the accounts, such as the old and the new name"`
	Address   *string         `json:"address" doc:"Of the client, null when unknown or cleared"`
	At        time.Time       `json:"at"`
}
