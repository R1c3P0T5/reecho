package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type addAnnouncementInput struct {
	Idempotent
	CompetitionID string `path:"competition"`
	Body          struct {
		Title        string   `json:"title,omitempty" doc:"One line"`
		Text         string   `json:"text" doc:"Markdown"`
		ChallengeIDs []string `json:"challenges,omitempty" nullable:"false" doc:"The challenges that it is about"`
	}
}

type announcementInput struct {
	AnnouncementID string `path:"announcement"`
}

type editAnnouncementInput struct {
	AnnouncementID string `path:"announcement"`
	Body           struct {
		Version      int64                 `json:"version" doc:"The version that the edit is based on"`
		Title        nonNullEdit[string]   `json:"title,omitzero"`
		Text         nonNullEdit[string]   `json:"text,omitzero"`
		ChallengeIDs nonNullEdit[[]string] `json:"challenges,omitzero" doc:"Replaces all links to challenges"`
	}
}

type announcementOutput struct {
	Body model.Announcement
}

type announcementsOutput struct {
	Body struct {
		Cursor        int64                `json:"cursor"`
		Announcements []model.Announcement `json:"announcements"`
	}
}

func (v v1) registerAnnouncements(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-announcements",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/announcements",
		Summary:     "List what the organizers announced, newest first",
		Errors:      teamErrors,
	}, v.announcements)
	huma.Register(api, huma.Operation{
		OperationID:   "add-announcement",
		Method:        http.MethodPost,
		Path:          "/competitions/{competition}/announcements",
		Summary:       "Add an announcement of the organizers",
		DefaultStatus: http.StatusCreated,
		Errors:        challengeWriteErrors,
	}, v.addAnnouncement)
	huma.Register(api, huma.Operation{
		OperationID: "edit-announcement",
		Method:      http.MethodPatch,
		Path:        "/announcements/{announcement}",
		Summary:     "Change the text of an announcement or the challenges that it is about",
		Errors:      challengeWriteErrors,
	}, v.editAnnouncement)
	huma.Register(api, huma.Operation{
		OperationID: "delete-announcement",
		Method:      http.MethodDelete,
		Path:        "/announcements/{announcement}",
		Summary:     "Delete an announcement",
		Errors:      teamErrors,
	}, v.deleteAnnouncement)
}

func (v v1) announcements(ctx context.Context, input *competitionInput) (*announcementsOutput, error) {
	announcements, cursor, err := v.service.Announcements(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	var output announcementsOutput
	output.Body.Cursor, output.Body.Announcements = cursor, announcements
	return &output, nil
}

func (v v1) addAnnouncement(ctx context.Context, input *addAnnouncementInput) (*announcementOutput, error) {
	added, err := v.service.AddAnnouncement(ctx, input.actor(ctx), input.CompetitionID, model.Announcement{
		Title: input.Body.Title, Text: input.Body.Text, ChallengeIDs: input.Body.ChallengeIDs,
	})
	if err != nil {
		return nil, err
	}
	return &announcementOutput{Body: added}, nil
}

func (v v1) editAnnouncement(ctx context.Context, input *editAnnouncementInput) (*announcementOutput, error) {
	edited, err := v.service.EditAnnouncement(ctx, actorFrom(ctx), input.AnnouncementID, model.AnnouncementEdit{
		Version: input.Body.Version, Title: input.Body.Title.value, Text: input.Body.Text.value,
		ChallengeIDs: input.Body.ChallengeIDs.value,
	})
	if err != nil {
		return nil, err
	}
	return &announcementOutput{Body: edited}, nil
}

func (v v1) deleteAnnouncement(ctx context.Context, input *announcementInput) (*struct{}, error) {
	return nil, v.service.DeleteAnnouncement(ctx, actorFrom(ctx), input.AnnouncementID)
}
