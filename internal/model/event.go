package model

import "time"

type EventType string

const (
	EventTeamChanged          EventType = "team_changed"
	EventInviteAdded          EventType = "invite_added"
	EventInviteDeleted        EventType = "invite_deleted"
	EventChallengeAdded       EventType = "challenge_added"
	EventChallengeUpdated     EventType = "challenge_updated"
	EventChallengeMoved       EventType = "challenge_moved"
	EventChallengeDeleted     EventType = "challenge_deleted"
	EventClaimed              EventType = "claimed"
	EventClaimRenewed         EventType = "claim_renewed"
	EventClaimReleased        EventType = "claim_released"
	EventClaimExpired         EventType = "claim_expired"
	EventFindingAdded         EventType = "finding_added"
	EventFindingEdited        EventType = "finding_edited"
	EventFindingJudged        EventType = "finding_judged"
	EventVerdictUndone        EventType = "verdict_undone"
	EventCommented            EventType = "commented"
	EventFlagAdded            EventType = "flag_added"
	EventFlagJudged           EventType = "flag_judged"
	EventAttachmentAdded      EventType = "attachment_added"
	EventAttachmentDeleted    EventType = "attachment_deleted"
	EventAttachmentRestored   EventType = "attachment_restored"
	EventAttachmentPurged     EventType = "attachment_purged"
	EventWriteupUpdated       EventType = "writeup_updated"
	EventWriteupAuthorChanged EventType = "writeup_author_changed"
	EventWriteupCompleted     EventType = "writeup_completed"
	EventWriteupReopened      EventType = "writeup_reopened"
	EventAnnouncementAdded    EventType = "announcement_added"
	EventAnnouncementEdited   EventType = "announcement_edited"
	EventAnnouncementDeleted  EventType = "announcement_deleted"
	EventAPITokenAdded        EventType = "token_added"
	EventAPITokenRevoked      EventType = "token_revoked"
	EventMemberChanged        EventType = "member_changed"
	EventMemberPasswordReset  EventType = "member_password_reset"
	// EventMemberProfileChanged asks open pages to load the member again. The system log records the change.
	EventMemberProfileChanged      EventType = "member_profile_changed"
	EventCompetitionChanged        EventType = "competition_changed"
	EventPlatformConnectionChanged EventType = "platform_connection_changed"
	EventPlatformSyncRequested     EventType = "platform_sync_requested"
	// EventPlatformAccountChanged is a change of the member of a platform account.
	EventPlatformAccountChanged EventType = "platform_account_changed"
	// EventSolversChanged is who CTFd says solved how many challenges.
	EventSolversChanged    EventType = "solvers_changed"
	EventChallengeLinked   EventType = "challenge_linked"
	EventChallengeUnlinked EventType = "challenge_unlinked"
	// EventHintsUnlocked is content that CTFd did not show before: a member unlocked the hints, or the CTF ended.
	EventHintsUnlocked EventType = "hints_unlocked"
	EventPointsChanged EventType = "points_changed"
	// EventChallengesImported ends a sync, with the number of challenges added since the last one, also by a sync that broke off.
	EventChallengesImported EventType = "challenges_imported"
	// EventAnnouncementsImported ends a sync that added several announcements, with their number.
	EventAnnouncementsImported EventType = "announcements_imported"
	// Nothing writes these two any more, but stored events have them.
	EventAssigned   EventType = "assigned"
	EventUnassigned EventType = "unassigned"
)

// EventData holds IDs and short values, never full text.
type EventData map[string]any

type Event struct {
	Seq           int64     `json:"seq"`
	TeamID        string    `json:"-"`
	Type          EventType `json:"type"`
	CompetitionID *string   `json:"competition"`
	ChallengeID   *string   `json:"challenge"`
	Actor         Actor     `json:"actor"`
	Data          EventData `json:"data"`
	At            time.Time `json:"at"`
	// These are what the event is about as it is now, and nil for every other event.
	Finding     *FindingHeadline `json:"-"`
	ClaimNote   *string          `json:"-"`
	ClaimResult *string          `json:"-"`
	// Silent keeps a new event from notifying anybody. It is not stored.
	Silent bool `json:"-"`
}

// Actor is a user, or the system that made the change without one.
type Actor struct {
	User   UserIdentity `json:"user,omitzero"`
	Client *Client      `json:"client" doc:"The client that acted for the user with an API token, null when the user or the system acted"`
	System System       `json:"system,omitempty" enum:"sync"`
}

type Client struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

func (a Actor) Is(other Actor) bool {
	if a.Client == nil || other.Client == nil {
		return a.User.ID == other.User.ID && a.Client == other.Client
	}
	return a.Client.ID == other.Client.ID
}

// ClientID is nil when the user acted.
func (a Actor) ClientID() *string {
	if a.Client == nil {
		return nil
	}
	return &a.Client.ID
}

type System string

const SystemSync System = "sync"

// EventPage runs from the oldest event to the newest. The next page starts after the cursor.
type EventPage struct {
	Cursor int64   `json:"cursor"`
	Events []Event `json:"events"`
	More   bool    `json:"more"`
}

// EventBatch brings a reader up to the cursor, where Reset stands for events that are too many to list.
type EventBatch struct {
	Cursor int64
	Events []Event
	// Notifications holds, by the seq of the event, the numbers of those that the reader got.
	Notifications map[int64]int64
	Reset         bool
}

// ChallengeNews is what a reader has not received of the events of a challenge after Since, oldest first.
// Events holds the first of Total up to Until.
type ChallengeNews struct {
	State        ChallengeState
	Since, Until int64
	Events       []Event
	Total        int
}
