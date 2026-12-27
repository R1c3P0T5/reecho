package httpapi

import (
	"context"
	"errors"
	"io"
	"net/http"
	"reflect"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type competitionLogoInput struct {
	CompetitionID string `path:"competition"`
	SHA256        string `path:"sha256" pattern:"^[0-9a-f]{64}$" doc:"The logo of the competition"`
}

func (v v1) registerCompetitionLogos(api huma.API) {
	competition := huma.SchemaFromType(api.OpenAPI().Components.Schemas, reflect.TypeFor[model.Competition]())
	const logoPath = "/competitions/{competition}/logo"
	huma.Register(api, huma.Operation{
		OperationID: "set-competition-logo",
		Method:      http.MethodPut,
		Path:        logoPath,
		Summary:     "Upload or replace the logo of a competition",
		Description: "A PNG, JPEG or GIF of at most 2 MiB, 40 megapixels and 16384 pixels on a side that is not animated. " +
			"The form has the field file.",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"application/json": {Schema: competition}}},
		},
		Errors: append([]int{
			http.StatusBadRequest, http.StatusRequestTimeout, http.StatusConflict, http.StatusRequestEntityTooLarge,
			http.StatusUnsupportedMediaType, http.StatusUnprocessableEntity, http.StatusTooManyRequests,
			http.StatusServiceUnavailable, http.StatusInsufficientStorage,
		}, teamErrors...),
	}, v.setCompetitionLogo)
	// huma would read a body that the operation declares into memory.
	api.OpenAPI().Paths[logoPath].Put.RequestBody = &huma.RequestBody{
		Required: true,
		Content: map[string]*huma.MediaType{"multipart/form-data": {Schema: &huma.Schema{
			Type:       "object",
			Required:   []string{"file"},
			Properties: map[string]*huma.Schema{"file": {Type: "string", Format: "binary"}},
		}}},
	}
	huma.Register(api, huma.Operation{
		OperationID: "remove-competition-logo",
		Method:      http.MethodDelete,
		Path:        logoPath,
		Summary:     "Remove the logo of a competition",
		Errors:      teamErrors,
	}, v.removeCompetitionLogo)
	huma.Register(api, huma.Operation{
		OperationID: "show-competition-logo",
		Method:      http.MethodGet,
		Path:        "/competitions/{competition}/logos/{sha256}/image",
		Summary:     "Show the logo of a competition",
		Description: "Only for the logo that the competition names.",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"image/png": {}, "image/jpeg": {}, "image/gif": {}}},
			"304": {Description: "The client has the picture already"},
		},
		Errors: append([]int{http.StatusBadRequest}, teamErrors...),
	}, v.showCompetitionLogo)
}

func (v v1) setCompetitionLogo(_ context.Context, input *competitionInput) (*huma.StreamResponse, error) {
	return v.receiveUpload(func(r *http.Request, body *uploadBody) (any, bool, error) {
		competition, err := v.setUploadedLogo(r, body, input.CompetitionID)
		return competition, false, err
	}), nil
}

func (v v1) setUploadedLogo(r *http.Request, body *uploadBody, competitionID string) (model.Competition, error) {
	form, err := r.MultipartReader()
	if err != nil {
		return model.Competition{}, newError(http.StatusUnsupportedMediaType, "the request body must be multipart/form-data")
	}
	part, err := form.NextPart()
	if errors.Is(err, io.EOF) || err == nil && part.FormName() != "file" {
		return model.Competition{}, errFileRequired
	}
	if err != nil {
		return model.Competition{}, errMalformedForm
	}
	return v.service.SetCompetitionLogo(r.Context(), actorFrom(r.Context()), competitionID, body.contentFrom(part))
}

func (v v1) removeCompetitionLogo(ctx context.Context, input *competitionInput) (*struct{}, error) {
	return nil, v.service.RemoveCompetitionLogo(ctx, actorFrom(ctx), input.CompetitionID)
}

func (v v1) showCompetitionLogo(_ context.Context, input *competitionLogoInput) (*huma.StreamResponse, error) {
	open := func(ctx context.Context) (service.AttachmentContent, error) {
		return v.service.OpenCompetitionLogo(ctx, actorFrom(ctx), input.CompetitionID, input.SHA256)
	}
	return v.answerContent(open, describePicture), nil
}
