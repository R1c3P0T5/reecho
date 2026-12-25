package model

// Notification tells a user about one event.
type Notification struct {
	Number      int64                    `json:"number" doc:"Grows with each notification of the user, whatever the team"`
	Read        bool                     `json:"read"`
	Team        TeamName                 `json:"team"`
	Competition *CompetitionName         `json:"competition" doc:"Null when the competition is deleted"`
	Challenge   *ChallengeOfNotification `json:"challenge" doc:"Null when the event is about several challenges"`
	Event       Event                    `json:"event"`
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

// NotificationPage runs from the newest notification to the oldest.
type NotificationPage struct {
	Unread        int            `json:"unread" doc:"Of every page and every team"`
	Notifications []Notification `json:"notifications"`
	More          bool           `json:"more"`
}
