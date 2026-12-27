package httpapi

import (
	"context"
	"net/http"
	"reflect"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type pictureInput struct {
	UserID string `path:"user"`
	SHA256 string `path:"sha256" pattern:"^[0-9a-f]{64}$" doc:"The profile picture of the user"`
}

func (v v1) registerProfilePictures(api huma.API) {
	account := huma.SchemaFromType(api.OpenAPI().Components.Schemas, reflect.TypeFor[model.Account]())
	const picturePath = "/me/picture"
	uploadErrors := []int{
		http.StatusBadRequest, http.StatusUnauthorized, http.StatusForbidden, http.StatusRequestTimeout,
		http.StatusRequestEntityTooLarge, http.StatusUnsupportedMediaType, http.StatusUnprocessableEntity,
		http.StatusTooManyRequests, http.StatusServiceUnavailable, http.StatusInsufficientStorage,
	}
	huma.Register(api, huma.Operation{
		OperationID: "set-picture",
		Method:      http.MethodPut,
		Path:        picturePath,
		Summary:     "Upload or replace the profile picture of the logged-in user",
		Description: "A PNG, JPEG or GIF of at most 2 MiB and 1024 pixels on a side that is not animated. " +
			"The form has the field file.",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"application/json": {Schema: account}}},
		},
		Errors: uploadErrors,
	}, v.setPicture)
	// huma would read a body that the operation declares into memory.
	api.OpenAPI().Paths[picturePath].Put.RequestBody = &huma.RequestBody{
		Required: true,
		Content: map[string]*huma.MediaType{"multipart/form-data": {Schema: &huma.Schema{
			Type:       "object",
			Required:   []string{"file"},
			Properties: map[string]*huma.Schema{"file": {Type: "string", Format: "binary"}},
		}}},
	}
	huma.Register(api, huma.Operation{
		OperationID: "remove-picture",
		Method:      http.MethodDelete,
		Path:        picturePath,
		Summary:     "Remove the profile picture of the logged-in user",
		Errors:      []int{http.StatusUnauthorized, http.StatusForbidden},
	}, v.removePicture)
	huma.Register(api, huma.Operation{
		OperationID: "show-picture",
		Method:      http.MethodGet,
		Path:        "/users/{user}/pictures/{sha256}/image",
		Summary:     "Show the profile picture of a user",
		Description: "For the user, the members of their teams and administrators. Only the picture that the user has.",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"image/png": {}, "image/jpeg": {}, "image/gif": {}}},
			"304": {Description: "The client has the picture already"},
		},
		Errors: append([]int{http.StatusBadRequest}, teamErrors...),
	}, v.showPicture)
}

func (v v1) setPicture(_ context.Context, _ *struct{}) (*huma.StreamResponse, error) {
	return v.receiveUpload(func(r *http.Request, body *uploadBody) (any, bool, error) {
		file, err := formFile(r, body)
		if err != nil {
			return nil, false, err
		}
		account, err := v.service.SetPicture(r.Context(), actorFrom(r.Context()), file)
		return account, false, err
	}), nil
}

func (v v1) removePicture(ctx context.Context, _ *struct{}) (*struct{}, error) {
	return nil, v.service.RemovePicture(ctx, actorFrom(ctx))
}

func (v v1) showPicture(_ context.Context, input *pictureInput) (*huma.StreamResponse, error) {
	open := func(ctx context.Context) (service.AttachmentContent, error) {
		return v.service.OpenPicture(ctx, actorFrom(ctx), input.UserID, input.SHA256)
	}
	return v.answerContent(open, describePicture), nil
}
