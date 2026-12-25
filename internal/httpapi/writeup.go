package httpapi

import (
	"context"
	"fmt"
	"mime"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type getWriteupInput struct {
	ChallengeID string `path:"challenge"`
	Version     int64  `query:"version" minimum:"1" doc:"An earlier version, instead of the current one"`
}

type writeupVersionsInput struct {
	ChallengeID string `path:"challenge"`
	Before      int64  `query:"before" minimum:"1" doc:"Return the versions before this one instead of the newest"`
	Limit       int    `query:"limit" minimum:"1" maximum:"200" default:"50"`
}

type writeupVersionsOutput struct {
	Body struct {
		Versions []model.WriteupVersion `json:"versions"`
		More     bool                   `json:"more"`
	}
}

type saveWriteupInput struct {
	ChallengeID string `path:"challenge"`
	Body        struct {
		Version int64  `json:"version" minimum:"0" doc:"The version that the text is based on, 0 for the first write"`
		Text    string `json:"text" doc:"Markdown, the whole writeup"`
	}
}

type writeupOutput struct {
	Body model.Writeup
}

// A writeup can hold flags, so no cache keeps one.
type readWriteupOutput struct {
	CacheControl string `header:"Cache-Control"`
	Body         model.Writeup
}

func (v v1) registerWriteups(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-writeup",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/writeup",
		Summary:     "Get the writeup of a challenge",
		Description: "Before the first write, version is 0 and text is empty.",
		Errors:      teamErrors,
	}, v.writeup)
	huma.Register(api, huma.Operation{
		OperationID: "list-writeup-versions",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/writeup/versions",
		Summary:     "List the versions of a writeup without their texts, newest first",
		Errors:      teamErrors,
	}, v.writeupVersions)
	huma.Register(api, huma.Operation{
		OperationID: "save-writeup",
		Method:      http.MethodPut,
		Path:        "/challenges/{challenge}/writeup",
		Summary:     "Write the writeup of a challenge",
		Description: "Answers 409 when there is a newer version than the given one. The current text changes nothing, whatever the version. Earlier versions are kept.",
		Errors:      challengeWriteErrors,
	}, v.saveWriteup)
	huma.Register(api, huma.Operation{
		OperationID: "get-writeup-document",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/writeups/document",
		Summary:     "Get the writeups of the solved challenges as one document, in parts",
		Description: "The text of writeups.md in the archive, with the pictures at paths on this server. " +
			"The text of each section follows its category_heading and, on its own line, <a id=\"anchor\"></a>.",
		Errors: teamErrors,
	}, v.writeupDocument)
	huma.Register(api, huma.Operation{
		OperationID: "download-writeups",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/writeups/archive",
		Summary:     "Download the writeups of a competition as a zip of Markdown files",
		Description: "category/challenge/README.md holds each writeup, beside the pictures that it shows, " +
			"and writeups.md those of the solved challenges. An answer that ends early is no archive.",
		Responses: map[string]*huma.Response{"200": {
			Description: "The archive",
			Content:     map[string]*huma.MediaType{"application/zip": {}},
		}},
		Errors: append([]int{http.StatusTooManyRequests}, teamErrors...),
	}, v.writeupArchive)
}

// writeupDocumentOutput is not cached, because a writeup can hold flags.
type writeupDocumentOutput struct {
	CacheControl string `header:"Cache-Control"`
	Body         model.WriteupDocument
}

// The routes of show-attachment-image and show-challenge-picture.
var pictureRoutes = service.PictureRoutes{
	Attachment: func(attachmentID string, version int64) string {
		return fmt.Sprintf("/api/v1/attachments/%s/versions/%d/image", attachmentID, version)
	},
	Challenge: func(challengeID, sha256 string) string {
		return fmt.Sprintf("/api/v1/challenges/%s/pictures/%s/image", challengeID, sha256)
	},
}

func (v v1) writeupDocument(ctx context.Context, input *competitionInput) (*writeupDocumentOutput, error) {
	document, err := v.service.WriteupDocument(ctx, actorFrom(ctx), input.CompetitionID, pictureRoutes)
	if err != nil {
		return nil, err
	}
	return &writeupDocumentOutput{CacheControl: "no-store", Body: document}, nil
}

// writeupArchive keeps the archive out of every cache, because a writeup can hold flags.
func (v v1) writeupArchive(ctx context.Context, input *competitionInput) (*huma.StreamResponse, error) {
	archive, err := v.service.WriteupArchive(ctx, actorFrom(ctx), input.CompetitionID)
	if err != nil {
		return nil, err
	}
	return &huma.StreamResponse{Body: func(ctx huma.Context) {
		defer archive.Close()
		r, w := humachi.Unwrap(ctx)
		header := w.Header()
		header.Set("Content-Type", "application/zip")
		header.Set("Content-Disposition",
			mime.FormatMediaType("attachment", map[string]string{"filename": archive.Name + "-writeups.zip"}))
		header.Set("Cache-Control", "no-store")

		connection := http.NewResponseController(w)
		deadline := &transferDeadline{set: connection.SetWriteDeadline, idle: downloadIdleTimeout}
		defer deadline.limitOnStop(v.stopping)()
		if err := archive.WriteZip(r.Context(), &pacedResponse{ResponseWriter: w, deadline: deadline}); err != nil {
			if r.Context().Err() == nil {
				log.Error("httpapi", "write writeup archive of competition %s failed, %v", input.CompetitionID, err)
			}
			// Ends the response without its last chunk, so that the download fails instead of passing for complete.
			panic(http.ErrAbortHandler)
		}
		if connection.Flush() == nil {
			deadline.lift()
		}
	}}, nil
}

func (v v1) writeup(ctx context.Context, input *getWriteupInput) (*readWriteupOutput, error) {
	writeup, err := v.service.Writeup(ctx, actorFrom(ctx), input.ChallengeID, input.Version)
	if err != nil {
		return nil, err
	}
	return &readWriteupOutput{CacheControl: "no-store", Body: writeup}, nil
}

func (v v1) writeupVersions(ctx context.Context, input *writeupVersionsInput) (*writeupVersionsOutput, error) {
	versions, more, err := v.service.WriteupVersions(ctx, actorFrom(ctx), input.ChallengeID, input.Before, input.Limit)
	if err != nil {
		return nil, err
	}
	var output writeupVersionsOutput
	output.Body.Versions, output.Body.More = versions, more
	return &output, nil
}

func (v v1) saveWriteup(ctx context.Context, input *saveWriteupInput) (*writeupOutput, error) {
	writeup, err := v.service.SaveWriteup(ctx, actorFrom(ctx), input.ChallengeID, input.Body.Version, input.Body.Text)
	if err != nil {
		return nil, err
	}
	return &writeupOutput{Body: writeup}, nil
}
