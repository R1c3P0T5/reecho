package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

var notificationErrors = []int{http.StatusUnauthorized, http.StatusForbidden}

type notificationsInput struct {
	Filter model.NotificationFilter `query:"filter" enum:"unread,mentions" doc:"Return only the unread ones or the mentions, instead of all"`
	Before int64                    `query:"before" minimum:"1" doc:"Return the notifications before this number instead of the newest"`
	Limit  int                      `query:"limit" minimum:"1" maximum:"200" default:"50"`
}

type notificationsOutput struct {
	Body model.NotificationPage
}

type readNotificationInput struct {
	Number int64 `path:"notification" minimum:"1"`
}

type readNotificationsInput struct {
	Body struct {
		UpTo      int64  `json:"up_to" minimum:"1" doc:"The number of the newest notification that the user has seen. Later ones stay unread"`
		Challenge string `json:"challenge,omitempty" doc:"Mark only those of this challenge, which leaves out announcements"`
	}
}

type unreadOutput struct {
	Body struct {
		Unread int `json:"unread" doc:"The notifications of every team that are still unread"`
	}
}

func (v v1) registerNotifications(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-notifications",
		Method:      http.MethodGet,
		Path:        "/me/notifications",
		Summary:     "List the notifications of the logged-in user from every team, newest first",
		Description: "The server keeps the newest 500 of a user in a team, and deletes those from a team that the user leaves.",
		Errors:      notificationErrors,
	}, v.notifications)
	huma.Register(api, huma.Operation{
		OperationID: "read-notification",
		Method:      http.MethodPut,
		Path:        "/me/notifications/{notification}/read",
		Summary:     "Mark a notification as read",
		Errors:      append([]int{http.StatusNotFound}, notificationErrors...),
	}, v.readNotification)
	huma.Register(api, huma.Operation{
		OperationID: "read-notifications",
		Method:      http.MethodPut,
		Path:        "/me/notifications/read",
		Summary:     "Mark the notifications up to a number as read, all or those of one challenge",
		Errors:      append([]int{http.StatusNotFound}, notificationErrors...),
	}, v.readNotifications)
}

func (v v1) notifications(ctx context.Context, input *notificationsInput) (*notificationsOutput, error) {
	page, err := v.service.Notifications(ctx, actorFrom(ctx), input.Filter, input.Before, input.Limit)
	if err != nil {
		return nil, err
	}
	return &notificationsOutput{Body: page}, nil
}

func (v v1) readNotification(ctx context.Context, input *readNotificationInput) (*unreadOutput, error) {
	return unreadAfter(v.service.ReadNotification(ctx, actorFrom(ctx), input.Number))
}

func (v v1) readNotifications(ctx context.Context, input *readNotificationsInput) (*unreadOutput, error) {
	actor, upTo := actorFrom(ctx), input.Body.UpTo
	if input.Body.Challenge != "" {
		return unreadAfter(v.service.ReadChallengeNotificationsUpTo(ctx, actor, input.Body.Challenge, upTo))
	}
	return unreadAfter(v.service.ReadNotificationsUpTo(ctx, actor, upTo))
}

func unreadAfter(unread int, err error) (*unreadOutput, error) {
	if err != nil {
		return nil, err
	}
	var output unreadOutput
	output.Body.Unread = unread
	return &output, nil
}
