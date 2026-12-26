package model

import "time"

// PlatformKind is the software of a platform.
type PlatformKind string

const PlatformCTFd PlatformKind = "ctfd"

type CTFdCredentialKind string

const (
	CTFdToken   CTFdCredentialKind = "token"
	CTFdSession CTFdCredentialKind = "session"
)

// PlatformConnection is the CTFd connection of a competition, without its credential.
type PlatformConnection struct {
	CompetitionID  string             `json:"-"`
	Kind           PlatformKind       `json:"kind" enum:"ctfd" doc:"The software of the platform"`
	URL            string             `json:"url"`
	CredentialKind CTFdCredentialKind `json:"credential_kind" enum:"token,session"`
	Account        string             `json:"account" doc:"Name of the CTFd account that the credential belongs to. CTFd records that this account opened every challenge that Reecho reads"`
	// OpenedChallenges counts the challenges of the competition that a sync has read in full.
	OpenedChallenges int              `json:"opened_challenges" doc:"Challenges that CTFd shows as opened by the account, because a sync read them"`
	LastSuccessAt    *time.Time       `json:"last_success_at"`
	LastFailure      *PlatformFailure `json:"last_failure" doc:"Null after a sync that succeeded"`
	IntervalMinutes  int              `json:"interval_minutes" doc:"Minutes between two syncs while the competition runs"`
	NextSyncAt       *time.Time       `json:"next_sync_at" doc:"Later than the interval after failures. Null after CTFd rejected the credential: only a new credential or a requested sync helps"`
	// AnnouncementsFailure does not fail the sync.
	AnnouncementsFailure *AnnouncementsFailureReason `json:"announcements_failure" enum:"credential_rejected,forbidden,not_offered,redirected,rate_limited,server_error,unexpected_response,too_large,unreachable,address_not_allowed,limit_reached" doc:"Why the last sync could not add the announcements, which stay as they were, or null. limit_reached leaves out only new ones"`
	// AnnouncementsReadAt is nil until a sync has read the announcements of this CTFd.
	AnnouncementsReadAt *time.Time `json:"-"`
	// Failures counts the failed syncs since the last success.
	Failures int `json:"-"`
	// FilesMissingSince is the first sync that left files for the next, or nil when none can bring more.
	FilesMissingSince *time.Time `json:"-"`
}

// CTFdSolve is what CTFd says about who solved a challenge.
type CTFdSolve struct {
	AccountID string
	Account   string
	// At is nil when CTFd gave no time.
	At *time.Time
	// Member is whom the account belongs to, or nil.
	Member *UserIdentity
	// IsChosen is true when a captain has chosen the member.
	IsChosen bool
}

// PlatformAccount is a user on CTFd who solved something of the competition.
type PlatformAccount struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Solves int    `json:"solves" doc:"Challenges of the competition that the account solved"`
	// Member is nil while the account belongs to nobody.
	Member   *UserIdentity `json:"member" doc:"Whose solves these count as: the chosen member, else the one that had the name of the account, ignoring case, who stays through renames. Null when neither is there"`
	IsChosen bool          `json:"is_chosen" doc:"A captain has chosen the member"`
}

// PlatformOverview is what a competition has of CTFd, with or without a connection.
type PlatformOverview struct {
	Connection       *PlatformConnection `json:"connection" doc:"The connection, or null without one"`
	ServerKeyMissing bool                `json:"server_key_missing" doc:"The server has lost the key that seals credentials, so it accepts none and no sync works until its administrator restores the key and restarts it"`
	// NameConflicts is never nil.
	NameConflicts []PlatformNameConflict `json:"name_conflicts" doc:"One for each challenge of the team that is not closed and has the name of a challenge from CTFd, compared as a sync does. Linking it to one of external_ids, or closing it, resolves the conflict"`
	// Accounts is never nil.
	Accounts []PlatformAccount `json:"accounts" doc:"The CTFd accounts that solved something of the competition, by name"`
}

type PlatformNameConflict struct {
	ChallengeID string   `json:"challenge" doc:"ID of the challenge of the team"`
	Name        string   `json:"name"`
	CTFdIDs     []string `json:"external_ids" doc:"The external_id of each challenge from CTFd with the name, never empty"`
}

type CTFdFailureReason string

// The reasons that are not one of package ctfd.
const (
	CTFdKeyUnavailable CTFdFailureReason = "key_unavailable"
	// CTFdInternalError is a failure of Reecho, which its log explains.
	CTFdInternalError CTFdFailureReason = "internal_error"
)

type PlatformFailure struct {
	At     time.Time         `json:"at"`
	Reason CTFdFailureReason `json:"reason" enum:"credential_rejected,forbidden,redirected,rate_limited,server_error,unexpected_response,too_large,unreachable,address_not_allowed,key_unavailable,internal_error" doc:"internal_error is a failure of Reecho, which its log explains"`
}

type AnnouncementsFailureReason string

// The reasons that are not one of package ctfd.
const (
	// AnnouncementsNotOffered is a 404: a proxy or plugin can take the announcements away.
	AnnouncementsNotOffered   AnnouncementsFailureReason = "not_offered"
	AnnouncementsLimitReached AnnouncementsFailureReason = "limit_reached"
)

// PlatformSync is the connection after a sync.
type PlatformSync struct {
	PlatformConnection
	Result *PlatformSyncResult `json:"result" doc:"Null when the sync failed"`
}

// PlatformSyncResult counts challenges, and announcements apart from them.
type PlatformSyncResult struct {
	Added         int                 `json:"added"`
	Linked        int                 `json:"linked" doc:"Challenges of the team that CTFd manages from now on, because exactly one had the name of exactly one challenge on CTFd"`
	Updated       int                 `json:"updated"`
	Missing       int                 `json:"missing" doc:"Newly missing on CTFd"`
	Skipped       int                 `json:"skipped" doc:"Listed by CTFd, which then refused or failed to show them. The next sync tries them again"`
	Announcements SyncedAnnouncements `json:"announcements"`
}

type SyncedAnnouncements struct {
	Added     int `json:"added"`
	Updated   int `json:"updated" doc:"With another text, or listed again after they were withdrawn"`
	Withdrawn int `json:"withdrawn" doc:"No longer listed by CTFd"`
}

// CTFdSourceInput is what a captain enters to connect a competition.
type CTFdSourceInput struct {
	URL            string
	CredentialKind CTFdCredentialKind
	Credential     string
	// IntervalMinutes is 0 for the default.
	IntervalMinutes int
}
