package model

// Notification tells a user about one event.
type Notification struct {
	Number      int64                    `json:"number" doc:"Grows with each notification of the user, whatever the team"`
	Read        bool                     `json:"read"`
	Team        TeamName                 `json:"team"`
	Competition *CompetitionName         `json:"competition" doc:"Null when the competition is deleted"`
	Challenge   *ChallengeOfNotification `json:"challenge" doc:"Null when the event is about several challenges"`
	Event       Event                    `json:"event"`
	Note        *string                  `json:"note" doc:"The note of a move, or of the judgment of a flag or finding. Untrusted text. Null without one, and for a mention, whose excerpt holds it"`
	// Excerpt can hold what the comment holds, a flag included.
	Excerpt *string `json:"excerpt" doc:"The start of the comment or state note that mentions the user, as one line of its source. Untrusted text. Null for every other notification"`
}

type TeamName struct {
	ID     string `json:"id"`
	Handle string `json:"handle"`
	Name   string `json:"name"`
}

type CompetitionName struct {
	ID     string `json:"id"`
	Handle string `json:"handle"`
	Name   string `json:"name"`
}

type ChallengeOfNotification struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Deleted bool   `json:"deleted" doc:"True when there is no page left to open"`
}

// NotificationFilter names a part of the notifications. It is empty for all of them.
type NotificationFilter string

const (
	FilterUnread   NotificationFilter = "unread"
	FilterMentions NotificationFilter = "mentions"
)

// NotificationPage runs from the newest notification to the oldest.
type NotificationPage struct {
	Unread        int            `json:"unread" doc:"Of every page and every team"`
	Notifications []Notification `json:"notifications"`
	More          bool           `json:"more"`
}
