package httpapi

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"github.com/R1c3P0T5/reecho/internal/model"
)

type challengeVersionsInput struct {
	ChallengeID string `path:"challenge"`
	Before      int64  `query:"before" minimum:"1" doc:"Return the versions before this one instead of the newest"`
	Limit       int    `query:"limit" minimum:"1" maximum:"200" default:"50"`
}

type challengeVersionsOutput struct {
	Body struct {
		Versions []model.ChallengeVersion `json:"versions"`
		More     bool                     `json:"more"`
	}
}

type challengeVersionInput struct {
	ChallengeID string `path:"challenge"`
	Version     int64  `path:"version" minimum:"1"`
}

type challengeVersionOutput struct {
	Body model.ChallengeRevision
}

func (v v1) registerChallengeVersions(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "list-challenge-versions",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/versions",
		Summary:     "List the versions of a challenge without their texts, newest first",
		Errors:      teamErrors,
	}, v.challengeVersions)
	huma.Register(api, huma.Operation{
		OperationID: "get-challenge-version",
		Method:      http.MethodGet,
		Path:        "/challenges/{challenge}/versions/{version}",
		Summary:     "Get a version of a challenge with its texts and files",
		Description: "The content of a file with a version is downloaded from the version of its attachment, " +
			"also when the challenge no longer has the file.",
		Errors: teamErrors,
	}, v.challengeVersion)
}

func (v v1) challengeVersions(
	ctx context.Context, input *challengeVersionsInput,
) (*challengeVersionsOutput, error) {
	versions, more, err := v.service.ChallengeVersions(ctx, actorFrom(ctx), input.ChallengeID, input.Before, input.Limit)
	if err != nil {
		return nil, err
	}
	var output challengeVersionsOutput
	output.Body.Versions, output.Body.More = versions, more
	return &output, nil
}

func (v v1) challengeVersion(ctx context.Context, input *challengeVersionInput) (*challengeVersionOutput, error) {
	revision, err := v.service.ChallengeRevision(ctx, actorFrom(ctx), input.ChallengeID, input.Version)
	if err != nil {
		return nil, err
	}
	return &challengeVersionOutput{Body: revision}, nil
}
