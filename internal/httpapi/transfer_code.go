package httpapi

import (
	"context"
	"net/http"
	"reflect"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// The code is in a header, because proxies log paths.
type transferInput struct {
	Code string `header:"Reecho-Transfer-Code" doc:"From the MCP tool download_attachment or upload_attachment"`
}

// storedUpload has no text that people wrote, because a model reads what the upload command prints.
type storedUpload struct {
	Attachment string `json:"attachment" doc:"The ID"`
	Version    int64  `json:"version"`
	SHA256     string `json:"sha256" doc:"In hexadecimal"`
	Size       int64  `json:"size" doc:"In bytes"`
}

func (v v1) registerCodeTransfers(api huma.API) {
	stored := huma.SchemaFromType(api.OpenAPI().Components.Schemas, reflect.TypeFor[storedUpload]())
	uploaded := func(description string) *huma.Response {
		return &huma.Response{
			Description: description, Content: map[string]*huma.MediaType{"application/json": {Schema: stored}},
		}
	}
	binary := map[string]*huma.MediaType{"application/octet-stream": {Schema: &huma.Schema{Type: "string", Format: "binary"}}}
	const path = "/transfer"
	huma.Register(api, huma.Operation{
		OperationID: "download-with-code",
		Method:      http.MethodGet,
		Path:        path,
		Summary:     "Download the file of a transfer code",
		Description: "The code works until its first complete download, for 5 minutes at most.",
		Security:    noLogin,
		Responses:   map[string]*huma.Response{"200": {Description: "OK", Content: binary}},
		Errors:      []int{http.StatusBadRequest, http.StatusForbidden, http.StatusNotFound},
	}, v.downloadWithCode)
	huma.Register(api, huma.Operation{
		OperationID: "upload-with-code",
		Method:      http.MethodPut,
		Path:        path,
		Summary:     "Upload the file of a transfer code",
		Description: "The body is the content alone. The code works until its first complete upload, and an upload must start within 5 minutes.",
		Security:    noLogin,
		Responses: map[string]*huma.Response{
			"200": uploaded("The current version has this content already"),
			"201": uploaded("Created"),
		},
		Errors: []int{
			http.StatusBadRequest, http.StatusForbidden, http.StatusNotFound, http.StatusRequestTimeout, http.StatusConflict,
			http.StatusRequestEntityTooLarge, http.StatusTooManyRequests, http.StatusServiceUnavailable,
		},
	}, v.uploadWithCode)
	// huma would read a body that the operation declares into memory.
	api.OpenAPI().Paths[path].Put.RequestBody = &huma.RequestBody{Required: true, Content: binary}
}

func (v v1) downloadWithCode(_ context.Context, input *transferInput) (*huma.StreamResponse, error) {
	return &huma.StreamResponse{Body: func(ctx huma.Context) {
		r, w := humachi.Unwrap(ctx)
		// Ranges could read the whole file in parts that never end the code.
		r.Header.Del("Range")
		if r.ContentLength != 0 {
			refuseBody(w)
			return
		}
		file, finish, err := v.service.OpenAttachmentWithCode(r.Context(), input.Code, clientAddress(r))
		if err != nil {
			writeError(w, errorResponse(r, err))
			return
		}
		defer func() { _ = file.Content.Close() }()
		nameDownload(w.Header(), file)
		describeDownload(w.Header(), file)
		if v.sendContent(w, r, file) {
			finish()
		}
	}}, nil
}

func (v v1) uploadWithCode(_ context.Context, input *transferInput) (*huma.StreamResponse, error) {
	return v.receiveUpload(func(r *http.Request, body *uploadBody) (any, bool, error) {
		return v.addUploadWithCode(r, body, input.Code)
	}), nil
}

func (v v1) addUploadWithCode(r *http.Request, body *uploadBody, code string) (stored storedUpload, added bool, err error) {
	upload, err := v.service.StartUploadWithCode(r.Context(), code, clientAddress(r))
	if err != nil {
		return stored, false, err
	}
	defer upload.Close()
	if err := upload.Receive(upload.Name(), body.contentFrom(body)); err != nil {
		return stored, false, err
	}
	attachment, added, err := upload.Add(r.Context(), model.SourceTeam)
	if err != nil {
		return stored, false, err
	}
	current := attachment.Current()
	return storedUpload{attachment.ID, current.Version, current.SHA256, current.Size}, added, nil
}
