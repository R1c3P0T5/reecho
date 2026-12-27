package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"os"
	"reflect"
	"strconv"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

const (
	// Room for the boundaries and the headers of the form around the file.
	maxUploadFormBytes = 1024 * 1024
	// An upload may take longer than the read timeout of the server while it keeps sending.
	uploadIdleTimeout = 30 * time.Second
	maxUploadDuration = time.Hour
	// Longer, because a slow client first empties the send buffer of the kernel.
	downloadIdleTimeout = 2 * time.Minute
	maxSourceBytes      = 16
)

type uploadAttachmentInput struct {
	ChallengeID string `path:"challenge"`
}

type attachmentInput struct {
	AttachmentID string `path:"attachment"`
}

type attachmentOutput struct {
	Body model.Attachment
}

type downloadAttachmentInput struct {
	AttachmentID string `path:"attachment"`
	Version      int64  `path:"version" minimum:"1"`
}

func (v v1) registerAttachments(api huma.API) {
	attachment := huma.SchemaFromType(api.OpenAPI().Components.Schemas, reflect.TypeFor[model.Attachment]())
	uploaded := func(description string) *huma.Response {
		return &huma.Response{
			Description: description, Content: map[string]*huma.MediaType{"application/json": {Schema: attachment}},
		}
	}
	const uploadPath = "/challenges/{challenge}/attachments"
	huma.Register(api, huma.Operation{
		OperationID: "upload-attachment",
		Method:      http.MethodPost,
		Path:        uploadPath,
		Summary:     "Upload a file of a challenge",
		Description: "A file with the source and name of an earlier one becomes its next version. " +
			"Nothing is added when the current version has the same content. " +
			"The source is team unless a person chooses challenge, for a file from the organizers. " +
			"A file can have 100 MiB, and the files of a team 10 GiB together. " +
			"An account and its clients can have 8 uploads in progress, and a further one is answered with 429.",
		Responses: map[string]*huma.Response{
			"200": uploaded("The current version has this content already"),
			"201": uploaded("Created"),
		},
		Errors: append([]int{
			http.StatusBadRequest, http.StatusRequestTimeout, http.StatusRequestEntityTooLarge,
			http.StatusUnsupportedMediaType, http.StatusTooManyRequests, http.StatusServiceUnavailable,
			http.StatusInsufficientStorage,
		}, challengeWriteErrors...),
	}, v.uploadAttachment)
	// huma would read a body that the operation declares into memory.
	api.OpenAPI().Paths[uploadPath].Post.RequestBody = &huma.RequestBody{
		Required: true,
		Content: map[string]*huma.MediaType{"multipart/form-data": {Schema: &huma.Schema{
			Type:     "object",
			Required: []string{"file"},
			Properties: map[string]*huma.Schema{
				"file":   {Type: "string", Format: "binary"},
				"source": {Type: "string", Enum: []any{model.SourceChallenge, model.SourceTeam}, Default: model.SourceTeam},
				"first_version": {Type: "boolean", Description: "The file was chosen with a new challenge. " +
					"It joins the first version while that is the current one, has no findings and was created by the sender."},
			},
		}}},
	}
	huma.Register(api, huma.Operation{
		OperationID: "delete-attachment",
		Method:      http.MethodDelete,
		Path:        "/attachments/{attachment}",
		Summary:     "Delete a file of the team with all its versions",
		Description: "Only the member who uploaded every version and captains can, and no API token. " +
			"They can restore the file for 30 days. Meanwhile it stays in the challenge without versions, " +
			"and an upload of its name makes another file. " +
			"A file from the organizers, or one that the current writeup names, is answered with 409.",
		Errors: challengeWriteErrors,
	}, v.deleteAttachment)
	huma.Register(api, huma.Operation{
		OperationID: "restore-attachment",
		Method:      http.MethodPost,
		Path:        "/attachments/{attachment}/restore",
		Summary:     "Restore a deleted file with all its versions",
		Description: "For those who can delete it. It is answered with 409 while another team file of the challenge has its name.",
		Errors:      challengeWriteErrors,
	}, v.restoreAttachment)
	huma.Register(api, huma.Operation{
		OperationID: "purge-attachment",
		Method:      http.MethodPost,
		Path:        "/attachments/{attachment}/purge",
		Summary:     "Permanently delete a deleted file",
		Description: "For those who can delete it. Without it, a deleted file is removed after 30 days.",
		Errors:      challengeWriteErrors,
	}, v.purgeAttachment)
	huma.Register(api, huma.Operation{
		OperationID: "download-attachment",
		Method:      http.MethodGet,
		Path:        "/attachments/{attachment}/versions/{version}",
		Summary:     "Download one version of an attachment",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"application/octet-stream": {}}},
		},
		Errors: append([]int{http.StatusBadRequest}, teamErrors...),
	}, v.downloadAttachment)
	huma.Register(api, huma.Operation{
		OperationID: "show-attachment-image",
		Method:      http.MethodGet,
		Path:        "/attachments/{attachment}/versions/{version}/image",
		Summary:     "Show one version of an attachment that is a picture",
		Description: "Only for a version whose image is not null. " +
			"That is a PNG, JPEG or GIF of at most 10 MiB, 40 megapixels and 16384 pixels on a side that is not animated. The answer is 404 for any other.",
		Responses: map[string]*huma.Response{
			"200": {Description: "OK", Content: map[string]*huma.MediaType{"image/png": {}, "image/jpeg": {}, "image/gif": {}}},
			"304": {Description: "The client has the picture already"},
		},
		Errors: append([]int{http.StatusBadRequest}, teamErrors...),
	}, v.showAttachmentImage)
}

func (v v1) deleteAttachment(ctx context.Context, input *attachmentInput) (*struct{}, error) {
	return nil, v.service.DeleteAttachment(ctx, actorFrom(ctx), input.AttachmentID)
}

func (v v1) restoreAttachment(ctx context.Context, input *attachmentInput) (*attachmentOutput, error) {
	attachment, err := v.service.RestoreAttachment(ctx, actorFrom(ctx), input.AttachmentID)
	if err != nil {
		return nil, err
	}
	return &attachmentOutput{Body: attachment}, nil
}

func (v v1) purgeAttachment(ctx context.Context, input *attachmentInput) (*struct{}, error) {
	return nil, v.service.PurgeAttachment(ctx, actorFrom(ctx), input.AttachmentID)
}

func (v v1) uploadAttachment(_ context.Context, input *uploadAttachmentInput) (*huma.StreamResponse, error) {
	return v.receiveUpload(func(r *http.Request, body *uploadBody) (any, bool, error) {
		return v.addUploadedFile(r, body, input.ChallengeID)
	}), nil
}

// receiveUpload answers with the result of receive, and with 201 when it added something.
func (v v1) receiveUpload(receive func(*http.Request, *uploadBody) (result any, added bool, err error)) *huma.StreamResponse {
	return &huma.StreamResponse{Body: func(ctx huma.Context) {
		r, w := humachi.Unwrap(ctx)
		body := &uploadBody{
			ReadCloser: http.MaxBytesReader(w, r.Body, service.MaxAttachmentBytes+maxUploadFormBytes),
			stopping:   v.stopping,
			deadline: &transferDeadline{
				set: http.NewResponseController(w).SetReadDeadline, idle: uploadIdleTimeout, end: time.Now().Add(maxUploadDuration),
			},
		}
		r.Body = body
		defer body.deadline.limitOnStop(v.stopping)()
		// net/http reads the rest of a refused upload before it answers.
		defer body.deadline.endWithin(transferStopTimeout)
		result, added, err := receive(r, body)
		if err != nil {
			writeError(w, body.errorResponse(r, err))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if added {
			w.WriteHeader(http.StatusCreated)
		}
		_ = json.NewEncoder(w).Encode(result)
	}}
}

// addUploadedFile reads the whole form before it adds the file, because the source can follow the file.
func (v v1) addUploadedFile(
	r *http.Request, body *uploadBody, challengeID string,
) (attachment model.Attachment, added bool, err error) {
	upload, err := v.service.StartUpload(r.Context(), actorFrom(r.Context()), challengeID)
	if err != nil {
		return attachment, false, err
	}
	defer upload.Close()
	form, err := r.MultipartReader()
	if err != nil {
		return attachment, false, newError(http.StatusUnsupportedMediaType, "the request body must be multipart/form-data")
	}
	source := model.SourceTeam
	read := map[string]bool{}
	for {
		part, err := form.NextPart()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return attachment, false, errMalformedForm
		}
		field := part.FormName()
		if read[field] {
			return attachment, false, errUnexpectedField
		}
		read[field] = true
		switch field {
		case "file":
			err = upload.Receive(browserEscapes.Replace(part.FileName()), body.contentFrom(part))
			// Writing the content to disk can outlast the deadline of the last read.
			body.deadline.extend()
		case "source":
			source, err = readSource(part)
		case "first_version":
			upload.FirstVersion, err = readFirstVersion(part)
		default:
			err = errUnexpectedField
		}
		if err != nil {
			return attachment, false, err
		}
	}
	if !read["file"] {
		return attachment, false, errFileRequired
	}
	// net/http would wait for the bytes that the client announced after the form, and an incomplete upload is not stored.
	if _, err := io.Copy(io.Discard, body); err != nil {
		return attachment, false, errMalformedForm
	}
	return upload.Add(r.Context(), source)
}

var (
	errMalformedForm       = newError(http.StatusBadRequest, "the request body is incomplete or malformed")
	errInvalidFirstVersion = newError(http.StatusUnprocessableEntity, "the field first_version must be true or false")
	errFileRequired        = newError(http.StatusUnprocessableEntity, "the form must have a file in the field file")
	errUnexpectedField     = newError(http.StatusUnprocessableEntity, "the form can have only the fields file, source and first_version, each once")
)

// The HTML standard has browsers escape these characters in a file name, and no others, not even the percent sign.
var browserEscapes = strings.NewReplacer("%22", `"`, "%0D", "\r", "%0A", "\n")

func readFirstVersion(part *multipart.Part) (bool, error) {
	text, err := io.ReadAll(io.LimitReader(part, int64(len("false"))+1))
	if err != nil {
		return false, errMalformedForm
	}
	value, err := strconv.ParseBool(string(text))
	if err != nil {
		return false, errInvalidFirstVersion
	}
	return value, nil
}

func readSource(part *multipart.Part) (model.AttachmentSource, error) {
	text, err := io.ReadAll(io.LimitReader(part, maxSourceBytes+1))
	if err != nil {
		return "", errMalformedForm
	}
	if len(text) > maxSourceBytes {
		return "", service.ErrInvalidAttachmentSource
	}
	return model.AttachmentSource(text), nil
}

// formFile returns the content of the field file, which is the first of the form.
func formFile(r *http.Request, body *uploadBody) (io.Reader, error) {
	form, err := r.MultipartReader()
	if err != nil {
		return nil, newError(http.StatusUnsupportedMediaType, "the request body must be multipart/form-data")
	}
	part, err := form.NextPart()
	if errors.Is(err, io.EOF) || err == nil && part.FormName() != "file" {
		return nil, errFileRequired
	}
	if err != nil {
		return nil, errMalformedForm
	}
	return body.contentFrom(part), nil
}

// uploadBody remembers why the upload broke off.
type uploadBody struct {
	io.ReadCloser
	stopping context.Context
	deadline *transferDeadline
	failure  error
}

// Read lifts the deadline with the last bytes: from then on its end would cancel the request,
// although only the disk and the database take time.
func (b *uploadBody) Read(buffer []byte) (int, error) {
	n, err := b.ReadCloser.Read(buffer)
	if errors.Is(err, io.EOF) {
		b.deadline.lift()
	}
	return b.record(n, err)
}

// contentFrom extends the deadline only for the content of the file. The rest of a form keeps the read timeout of the server.
func (b *uploadBody) contentFrom(source io.Reader) io.Reader {
	return readerFunc(func(buffer []byte) (int, error) {
		b.deadline.extend()
		return b.record(source.Read(buffer))
	})
}

// record keeps the first failure of a read of the body or of a part of its form.
func (b *uploadBody) record(n int, err error) (int, error) {
	if err != nil && !errors.Is(err, io.EOF) && b.failure == nil {
		b.failure = err
	}
	return n, err
}

type readerFunc func([]byte) (int, error)

func (read readerFunc) Read(buffer []byte) (int, error) { return read(buffer) }

// errorResponse blames the client for an error that follows a failed read of the body, unless the server stops.
func (b *uploadBody) errorResponse(r *http.Request, err error) *errorBody {
	_, tooLarge := errors.AsType[*http.MaxBytesError](b.failure)
	switch {
	case tooLarge:
		return errorResponse(r, service.ErrFileTooLarge)
	case errors.Is(b.failure, os.ErrDeadlineExceeded) && b.stopping.Err() != nil:
		return errorResponse(r, service.ErrStopping)
	case errors.Is(b.failure, os.ErrDeadlineExceeded):
		return newError(http.StatusRequestTimeout, "the upload took too long")
	}
	if answer, ok := errors.AsType[*errorBody](err); ok {
		return answer
	}
	if b.failure != nil {
		return errMalformedForm
	}
	return errorResponse(r, err)
}

type openAttachment func(context.Context, service.Actor, string, int64) (service.AttachmentContent, error)

func (v v1) downloadAttachment(_ context.Context, input *downloadAttachmentInput) (*huma.StreamResponse, error) {
	return v.answerContent(v.openedAttachment(v.service.OpenAttachment, input), describeDownload), nil
}

// describeDownload gives a type that never depends on the content, so that no browser shows or runs the file.
func describeDownload(header http.Header, _ service.AttachmentContent) {
	header.Set("Content-Type", "application/octet-stream")
	header.Set("Cache-Control", "private, no-store")
}

func (v v1) showAttachmentImage(_ context.Context, input *downloadAttachmentInput) (*huma.StreamResponse, error) {
	return v.answerContent(v.openedAttachment(v.service.OpenAttachmentImage, input), describePicture), nil
}

func describePicture(header http.Header, file service.AttachmentContent) {
	// Browsers show an image whatever its type says, so the service lets only pictures of these types through.
	header.Set("Content-Type", "image/"+string(file.Image.Format))
	header.Set("Content-Security-Policy", "default-src 'none'; sandbox")
	header.Set("Cross-Origin-Resource-Policy", "same-origin")
	// A browser keeps the picture, but asks before each use whether the user may still see it.
	header.Set("Cache-Control", "private, no-cache")
	header.Set("ETag", `"`+file.Hash+`"`)
}

type openContent func(context.Context) (service.AttachmentContent, error)

func (v v1) openedAttachment(open openAttachment, input *downloadAttachmentInput) openContent {
	return func(ctx context.Context) (service.AttachmentContent, error) {
		return open(ctx, actorFrom(ctx), input.AttachmentID, input.Version)
	}
}

// answerContent makes a browser save the file when someone opens its address, a picture too.
func (v v1) answerContent(
	open openContent, describe func(http.Header, service.AttachmentContent),
) *huma.StreamResponse {
	return &huma.StreamResponse{Body: func(ctx huma.Context) {
		r, w := humachi.Unwrap(ctx)
		if r.ContentLength != 0 {
			refuseBody(w)
			return
		}
		file, err := open(r.Context())
		if err != nil {
			writeError(w, errorResponse(r, err))
			return
		}
		defer func() { _ = file.Content.Close() }()
		nameDownload(w.Header(), file)
		describe(w.Header(), file)
		v.sendContent(w, r, file)
	}}
}

func nameDownload(header http.Header, file service.AttachmentContent) {
	header.Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": file.Name}))
}

// sendContent is complete when it has sent the last byte of the file.
func (v v1) sendContent(w http.ResponseWriter, r *http.Request, file service.AttachmentContent) (complete bool) {
	connection := http.NewResponseController(w)
	deadline := &transferDeadline{set: connection.SetWriteDeadline, idle: downloadIdleTimeout}
	defer deadline.limitOnStop(v.stopping)()
	response := &pacedResponse{ResponseWriter: w, deadline: deadline}
	http.ServeContent(response, r, "", file.At, file.Content)
	// The deadline must cover the last bytes and not the next response on the connection.
	if connection.Flush() != nil {
		return false
	}
	deadline.lift()
	position, err := file.Content.Seek(0, io.SeekCurrent)
	if err != nil || response.broken {
		return false
	}
	size, err := file.Content.Seek(0, io.SeekEnd)
	return err == nil && position == size
}
