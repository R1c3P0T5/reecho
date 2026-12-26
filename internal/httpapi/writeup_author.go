package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type nameWriteupAuthorInput struct {
	ChallengeID string `path:"challenge"`
	Body        struct {
		User         string `json:"user" doc:"The ID of a member of the team"`
		IfUnassigned bool   `json:"if_unassigned,omitempty" doc:"Fail with 409 writeup_author_assigned when somebody else is the author"`
	}
}

type writeupAuthorOutput struct {
	Body struct {
		Author *model.WriteupAuthor `json:"author" doc:"Null when there is nobody"`
	}
}

type writeupsDueOutput struct {
	Body []model.WriteupDue
}

func (v v1) registerWriteupAuthors(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-writeups-due",
		Method:      http.MethodGet,
		Path:        "/me/writeups-due",
		Summary:     "List the solved challenges that the logged-in user is to write a writeup of",
		Description: "From every team, the competitions that are running, have no times, or ended at most 30 days ago. " +
			"At most 50, the latest competition first, then the latest solve.",
		Errors: []int{http.StatusUnauthorized, http.StatusForbidden},
	}, v.writeupsDue)
	huma.Register(api, huma.Operation{
		OperationID: "name-writeup-author",
		Method:      http.MethodPut,
		Path:        "/challenges/{challenge}/writeup/author",
		Summary:     "Name the member who writes the writeup",
		Description: "Only for a solved challenge, else 409. API tokens may not. The author does not limit who can write.",
		Errors:      challengeWriteErrors,
	}, v.nameWriteupAuthor)
	huma.Register(api, huma.Operation{
		OperationID: "reset-writeup-author",
		Method:      http.MethodDelete,
		Path:        "/challenges/{challenge}/writeup/author",
		Summary:     "Return the writeup to its default author",
		Description: "The default is who solved the challenge. API tokens may not.",
		Errors:      challengeWriteErrors,
	}, v.resetWriteupAuthor)
}

func (v v1) nameWriteupAuthor(ctx context.Context, input *nameWriteupAuthorInput) (*writeupAuthorOutput, error) {
	name := v.service.NameWriteupAuthor
	if input.Body.IfUnassigned {
		name = v.service.NameUnassignedWriteupAuthor
	}
	author, err := name(ctx, actorFrom(ctx), input.ChallengeID, input.Body.User)
	return newWriteupAuthorOutput(author, err)
}

func (v v1) resetWriteupAuthor(ctx context.Context, input *challengeInput) (*writeupAuthorOutput, error) {
	author, err := v.service.ResetWriteupAuthor(ctx, actorFrom(ctx), input.ChallengeID)
	return newWriteupAuthorOutput(author, err)
}

func newWriteupAuthorOutput(author *model.WriteupAuthor, err error) (*writeupAuthorOutput, error) {
	if err != nil {
		return nil, err
	}
	var output writeupAuthorOutput
	output.Body.Author = author
	return &output, nil
}

func (v v1) writeupsDue(ctx context.Context, _ *struct{}) (*writeupsDueOutput, error) {
	due, err := v.service.WriteupsDue(ctx, actorFrom(ctx))
	if err != nil {
		return nil, err
	}
	return &writeupsDueOutput{Body: due}, nil
}
