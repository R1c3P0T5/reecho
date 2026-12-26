package ctfd

import (
	"context"
	"net/http"
	"strconv"
	"time"
)

// Announcement is what CTFd calls a notification.
type Announcement struct {
	// ID can belong to another announcement once this one is deleted.
	ID    string
	Title string
	// Text is Markdown that can hold HTML.
	Text string
	// At is nil when CTFd gives no time that can be read.
	At *time.Time
}

// Announcements returns those for everyone and for the account that read the snapshot, cut to the limits of this package.
// CTFd lists those for other teams and users to everyone. An answer that it cannot read whole is a failure,
// because what a list leaves out counts as deleted.
func (c *Client) Announcements(ctx context.Context, source Source, snapshot Snapshot) ([]Announcement, error) {
	var listed []struct {
		ID      int64   `json:"id"`
		Title   *string `json:"title"`
		Content *string `json:"content"`
		Date    *string `json:"date"`
		UserID  *int64  `json:"user_id"`
		TeamID  *int64  `json:"team_id"`
	}
	nextPage, err := c.read(source).get(ctx, "/notifications", &listed)
	if err != nil {
		return nil, err
	}
	// No version of CTFd has pages here.
	if nextPage != 0 {
		return nil, &Error{Reason: UnexpectedResponse, Status: http.StatusOK, detail: "the announcements have pages"}
	}
	account := snapshot.account
	announcements := []Announcement{}
	for _, l := range listed {
		if l.ID <= 0 {
			return nil, &Error{Reason: UnexpectedResponse, Status: http.StatusOK}
		}
		isForOtherTeam := l.TeamID != nil && (account.TeamID == nil || *l.TeamID != *account.TeamID)
		isForOtherUser := l.UserID != nil && *l.UserID != account.ID
		if isForOtherTeam || isForOtherUser {
			continue
		}
		announcement := Announcement{
			ID:    strconv.FormatInt(l.ID, 10),
			Title: cut(textOrEmpty(l.Title), maxLineBytes), Text: cut(textOrEmpty(l.Content), maxTextBytes),
		}
		announcement.At = publicationTime(textOrEmpty(l.Date))
		announcements = append(announcements, announcement)
	}
	return announcements, nil
}

// publicationTime is nil for a text that is no time, and for a time before 1970 or after the year 9999,
// which JSON cannot hold in all cases.
func publicationTime(text string) *time.Time {
	at, err := time.Parse(time.RFC3339, text)
	if err != nil || at.Unix() < 0 || at.UTC().Year() > 9999 {
		return nil
	}
	return &at
}
