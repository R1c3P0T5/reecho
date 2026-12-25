package mcpserver

import (
	"context"
	"fmt"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/service"
)

type getChallengeChangesInput struct {
	Challenge    string `json:"challenge" jsonschema:"The ID of the challenge"`
	SinceVersion int64  `json:"since_version" jsonschema:"The version to compare from, such as the challenge_version of a finding with before_update"`
	ToVersion    *int64 `json:"to_version,omitempty" jsonschema:"The version to compare with, the current one when absent"`
	DiffFrom     *int   `json:"diff_from,omitempty" jsonschema:"The position in bytes that a cut diff names, to read on from there. Give the to_version of the first result with it"`
}

type challengeChanges struct {
	Challenge   string    `json:"challenge"`
	FromVersion int64     `json:"from_version"`
	FromAt      time.Time `json:"from_at"`
	ToVersion   int64     `json:"to_version"`
	ToAt        time.Time `json:"to_at"`
	// Changed names what differs, and Diff shows how.
	Changed []string       `json:"changed"`
	Diff    *untrustedText `json:"diff,omitempty"`
}

func (t tools) addChallengeChanges(server *mcp.Server) {
	addTool(t, server, mcp.Tool{
		Name: "get_challenge_changes",
		Description: "See what differs between two versions of a challenge: name, category, author, connection, description, hints and files. " +
			"Use it when a finding has before_update, to check whether it still holds. " +
			"diff marks a removed line with - and an added one with +, and leaves out what stayed. " +
			"A long diff is cut: full_text_hint says how to read on.",
		Annotations: reads,
	}, t.getChallengeChanges)
}

func (t tools) getChallengeChanges(
	ctx context.Context, actor service.Actor, input getChallengeChangesInput,
) (challengeChanges, error) {
	current, err := t.service.ChallengeRevision(ctx, actor, input.Challenge, 0)
	if err != nil {
		return challengeChanges{}, err
	}
	toVersion := current.Version
	if input.ToVersion != nil {
		toVersion = *input.ToVersion
	}
	if input.SinceVersion < 1 || input.SinceVersion > toVersion || toVersion > current.Version {
		return challengeChanges{}, invalidCall(fmt.Sprintf(
			"since_version and to_version must be from 1 to %d, the current version, and since_version not the larger one",
			current.Version))
	}
	from, err := t.service.ChallengeRevision(ctx, actor, input.Challenge, input.SinceVersion)
	if err != nil {
		return challengeChanges{}, err
	}
	to, err := t.service.ChallengeRevision(ctx, actor, input.Challenge, toVersion)
	if err != nil {
		return challengeChanges{}, err
	}
	position := 0
	if input.DiffFrom != nil {
		position = *input.DiffFrom
	}
	changed, diff := compareRevisions(from, to)
	return challengeChanges{
		Challenge: input.Challenge, FromVersion: from.Version, FromAt: from.At, ToVersion: to.Version, ToAt: to.At,
		Changed: changed, Diff: textFrom(diff, position, maxPageBytes, readChangesHint),
	}, nil
}

// compareRevisions marks every line that someone wrote, so that none passes for a heading of a part.
func compareRevisions(from, to model.ChallengeRevision) (changed []string, diff string) {
	var whole strings.Builder
	changed = []string{}
	part := func(name, heading, before, after string) {
		if before == after {
			return
		}
		if !slices.Contains(changed, name) {
			changed = append(changed, name)
		}
		whole.WriteString(heading + ":\n")
		oldLines, newLines := splitLines(before), splitLines(after)
		if slices.Equal(oldLines, newLines) {
			whole.WriteString("only the line breaks differ\n")
			return
		}
		writeDiff(&whole, oldLines, newLines)
	}
	part("name", "name", from.Name, to.Name)
	part("category", "category", from.Category, to.Category)
	part("author", "author", from.Author, to.Author)
	part("connection", "connection", from.Connection, to.Connection)
	part("description", "description", from.Description, to.Description)
	hintsBefore, hintsAfter := hintTexts(from.Hints), hintTexts(to.Hints)
	for _, id := range keysOfBoth(hintsBefore, hintsAfter, model.CompareExternalIDs) {
		part("hints", "hint "+id, hintsBefore[id], hintsAfter[id])
	}
	filesBefore, filesAfter := fileTexts(from.Files), fileTexts(to.Files)
	for _, id := range keysOfBoth(filesBefore, filesAfter, strings.Compare) {
		part("files", "file", filesBefore[id], filesAfter[id])
	}
	return changed, whole.String()
}

func keysOfBoth(before, after map[string]string, compare func(a, b string) int) []string {
	keys := slices.AppendSeq(slices.Collect(maps.Keys(before)), maps.Keys(after))
	slices.SortFunc(keys, compare)
	return slices.Compact(keys)
}

func hintTexts(hints []model.Hint) map[string]string {
	texts := map[string]string{}
	for _, h := range hints {
		content := "(locked)"
		if h.Content != nil {
			content = *h.Content
		}
		texts[h.ID] = fmt.Sprintf("%s (cost %d)\n%s", h.Title, h.Cost, content)
	}
	return texts
}

// fileTexts name the attachment, because list_attachments leaves out a file that the challenge no longer has.
func fileTexts(files []model.RevisionFile) map[string]string {
	texts := map[string]string{}
	for _, f := range files {
		content := "not stored"
		if f.Version != nil {
			content = fmt.Sprintf("%d bytes, sha256 %s, attachment %s version %d", *f.Size, *f.SHA256, f.AttachmentID, *f.Version)
		}
		texts[f.AttachmentID] = fmt.Sprintf("%s (%s)", f.Name, content)
	}
	return texts
}
