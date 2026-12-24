package model

import "time"

type CTFdCredentialKind string

const (
	CTFdToken   CTFdCredentialKind = "token"
	CTFdSession CTFdCredentialKind = "session"
)

// CTFdSource is the CTFd connection of a competition, without its credential.
type CTFdSource struct {
	CompetitionID  string             `json:"-"`
	URL            string             `json:"url"`
	CredentialKind CTFdCredentialKind `json:"credential_kind" enum:"token,session"`
	Account        string             `json:"account" doc:"Name of the CTFd account that the credential belongs to. CTFd records that this account opened every challenge that Reecho reads"`
	// OpenedChallenges counts the challenges of the competition that a sync has read in full.
	OpenedChallenges int          `json:"opened_challenges" doc:"Challenges that CTFd shows as opened by the account, because a sync read them"`
	LastSuccessAt    *time.Time   `json:"last_success_at"`
	LastFailure      *CTFdFailure `json:"last_failure" doc:"Null after a sync that succeeded"`
}

type CTFdFailureReason string

// CTFdKeyUnavailable is the only reason that is not one of package ctfd.
const CTFdKeyUnavailable CTFdFailureReason = "key_unavailable"

type CTFdFailure struct {
	At     time.Time         `json:"at"`
	Reason CTFdFailureReason `json:"reason" enum:"credential_rejected,forbidden,redirected,rate_limited,server_error,unexpected_response,too_large,unreachable,address_not_allowed,key_unavailable"`
}

// CTFdSync is the connection after a sync.
type CTFdSync struct {
	CTFdSource
	Result *CTFdSyncResult `json:"result" doc:"Null when the sync failed"`
}

// CTFdSyncResult counts challenges.
type CTFdSyncResult struct {
	Added   int `json:"added"`
	Updated int `json:"updated"`
	Missing int `json:"missing" doc:"Newly missing on CTFd"`
	Skipped int `json:"skipped" doc:"Listed by CTFd, which then refused or failed to show them. The next sync tries them again"`
}

// CTFdOverview is what a competition has of CTFd, with or without a connection.
type CTFdOverview struct {
	Source           *CTFdSource `json:"source" doc:"The connection, or null without one"`
	ServerKeyMissing bool        `json:"server_key_missing" doc:"The server has lost the key that seals credentials, so it accepts none and no sync works until its administrator restores the key and restarts it"`
}

// CTFdSourceInput is what a captain enters to connect a competition.
type CTFdSourceInput struct {
	URL            string
	CredentialKind CTFdCredentialKind
	Credential     string
}
