package service

import (
	"context"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// PictureRoutes gives the addresses at which a logged-in reader loads the stored pictures.
type PictureRoutes struct {
	Attachment func(attachmentID string, version int64) string
	Challenge  func(challengeID, sha256 string) string
}

// WriteupDocument is the collected document of the archive in parts, with the addresses of its pictures on this
// server in place of their paths in the archive.
func (s *Service) WriteupDocument(
	ctx context.Context, actor Actor, competitionID string, routes PictureRoutes,
) (document model.WriteupDocument, err error) {
	var competition model.Competition
	var written []writtenChallenge
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if competition, err = authorizeCompetition(tx, actor, viewTeam, competitionID); err != nil {
			return err
		}
		written, err = writtenChallenges(tx, competitionID)
		return err
	})
	if err != nil {
		return model.WriteupDocument{}, err
	}
	return servedDocument(ctx, competition.Name, written, routes)
}

func servedDocument(
	ctx context.Context, competition string, challenges []writtenChallenge, routes PictureRoutes,
) (document model.WriteupDocument, err error) {
	var entries []documentEntry
	var pictures [][]model.DocumentPicture
	for _, challenge := range byCategory(challenges) {
		if err := ctx.Err(); err != nil {
			return model.WriteupDocument{}, err
		}
		if challenge.State != model.StateSolved {
			continue
		}
		entry, shown := servedEntry(challenge, routes)
		entries, pictures = append(entries, entry), append(pictures, shown)
	}
	document.Sections = make([]model.WriteupSection, 0, len(entries))
	if len(entries) == 0 {
		return document, nil
	}
	contents, sections := collectedParts(competition, entries)
	document.Contents = contents
	for i, section := range sections {
		document.Sections = append(document.Sections, model.WriteupSection{
			ChallengeID: entries[i].challenge.ID, Anchor: section.anchor,
			CategoryHeading: section.categoryHeading, Text: section.text, Pictures: pictures[i],
		})
	}
	return document, nil
}

// servedEntry also returns the stored pictures that the entry shows.
func servedEntry(challenge writtenChallenge, routes PictureRoutes) (documentEntry, []model.DocumentPicture) {
	shown := []model.DocumentPicture{}
	listed := map[string]bool{}
	address := func(picture storedPicture) string {
		served := routes.Challenge(challenge.ID, picture.hash)
		if picture.attachment != "" {
			served = routes.Attachment(picture.attachment, picture.version)
		}
		if !listed[served] {
			listed[served] = true
			shown = append(shown, model.DocumentPicture{Address: served, Width: picture.width, Height: picture.height})
		}
		return served
	}
	description := descriptionMarkdown(challenge.Challenge)(address)
	text := replacePictureAddresses(challenge.writeup.Text, func(written string) (string, bool) {
		picture, ok := namedPicture(challenge.pictures, written)
		if !ok {
			return "", false
		}
		return address(picture), true
	})
	return documentEntry{challenge.Challenge, challenge.solver, description, text}, shown
}
