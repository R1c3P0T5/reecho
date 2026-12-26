package service

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	// maxAnnouncementsOfSync takes the newest. Older ones that are stored stay as they are.
	maxAnnouncementsOfSync = 200
	// maxPlatformAnnouncements bounds what a CTFd that lists others each time can store.
	maxPlatformAnnouncements = 500
)

// announcementReading is what CTFd answered: every announcement for the account, the newest first, or a failure.
type announcementReading struct {
	listed  []ctfd.Announcement
	failure *ctfd.Error
}

// readAnnouncements returns an error only when the server fails. A sync goes on without the announcements.
func (s *Service) readAnnouncements(
	ctx context.Context, source model.PlatformConnection, from ctfd.Source, snapshot ctfd.Snapshot,
) (reading announcementReading, err error) {
	limited, cancel := context.WithTimeout(ctx, ctfdSyncTimeout)
	defer cancel()
	reading.listed, err = s.ctfd.Announcements(limited, from, snapshot)
	switch {
	case err == nil:
		slices.SortStableFunc(reading.listed, func(a, b ctfd.Announcement) int { return compareAnnouncementAge(b, a) })
		return reading, nil
	case ctx.Err() != nil:
		return reading, ctx.Err()
	case errors.Is(err, context.DeadlineExceeded):
		reading.failure = &ctfd.Error{Reason: ctfd.Unreachable}
	default:
		var isFailure bool
		if reading.failure, isFailure = errors.AsType[*ctfd.Error](err); !isFailure {
			return reading, err
		}
	}
	log.Warn("sync", "read announcements of competition %s failed, %v", source.CompetitionID, err)
	return reading, nil
}

// compareAnnouncementAge puts one without a time before the others.
func compareAnnouncementAge(a, b ctfd.Announcement) int {
	if a.At != nil && b.At != nil && !a.At.Equal(*b.At) {
		return a.At.Compare(*b.At)
	}
	if (a.At == nil) != (b.At == nil) {
		if a.At == nil {
			return -1
		}
		return 1
	}
	return model.CompareExternalIDs(a.ID, b.ID)
}

func announcementsFailureOf(failure *ctfd.Error) model.AnnouncementsFailureReason {
	if failure.Status == http.StatusNotFound {
		return model.AnnouncementsNotOffered
	}
	return model.AnnouncementsFailureReason(failure.Reason)
}

// saveAnnouncements runs after the challenges are saved, which the announcements can name. A sync that breaks off
// between two of its transactions leaves the rest to the next one.
func (s *Service) saveAnnouncements(
	ctx context.Context, source model.PlatformConnection, sealed []byte, reading announcementReading,
) (saved model.SyncedAnnouncements, err error) {
	merge := &announcementMerge{}
	if reading.failure == nil {
		if merge, err = s.planAnnouncements(ctx, source, reading.listed); err != nil {
			return saved, err
		}
	}
	for isDone := false; !isDone && err == nil; {
		err = s.write(ctx, func(tx *store.Tx) error {
			latest, err := tx.SealedCTFdCredential(source.CompetitionID)
			if err != nil {
				return err
			}
			if !bytes.Equal(latest, sealed) {
				return ErrCTFdSourceChanged
			}
			if reading.failure != nil {
				isDone = true
				return tx.RecordAnnouncementsFailure(source.CompetitionID, announcementsFailureOf(reading.failure))
			}
			isDone, err = s.mergeAnnouncements(tx, source.CompetitionID, merge)
			return err
		})
	}
	return merge.saved, err
}

// announcementMerge is what one sync changes about the announcements, in one transaction or several.
type announcementMerge struct {
	// namesReadAt is when the names of the challenges were read. A challenge that gets its name later is for the next sync.
	namesReadAt time.Time
	isFirstSync bool
	steps       []announcementStep
	// onlyNew is the one new announcement of a sync, which the last transaction adds with its notification, or nil.
	onlyNew *model.Announcement
	failure *model.AnnouncementsFailureReason
	// exists holds the challenges of the competition as the running transaction finds them.
	exists map[string]bool
	saved  model.SyncedAnnouncements
}

type announcementStep func(*store.Tx, model.Competition) error

// planAnnouncements compares what CTFd lists with what is stored. No transaction waits for it,
// because the search for names can take long.
func (s *Service) planAnnouncements(
	ctx context.Context, source model.PlatformConnection, listed []ctfd.Announcement,
) (*announcementMerge, error) {
	var stored []model.Announcement
	var challenges []store.ChallengeKey
	var newlyNamed []string
	var ofPlatforms int
	merge := &announcementMerge{}
	err := s.store.Read(ctx, func(tx *store.Tx) error {
		latest, err := tx.CTFdSource(source.CompetitionID)
		if err != nil {
			return err
		}
		var since time.Time
		if merge.isFirstSync = latest.AnnouncementsReadAt == nil; !merge.isFirstSync {
			since = *latest.AnnouncementsReadAt
		}
		merge.namesReadAt = tx.Now()
		if newlyNamed, err = tx.ChallengesNamedSince(source.CompetitionID, since); err != nil {
			return err
		}
		if challenges, err = tx.ChallengeKeys(source.CompetitionID); err != nil {
			return err
		}
		if _, ofPlatforms, err = tx.CountAnnouncements(source.CompetitionID); err != nil {
			return err
		}
		stored, err = tx.Announcements(source.CompetitionID)
		return err
	})
	if err != nil {
		return nil, err
	}

	managed := map[announcementKey]model.Announcement{}
	for _, a := range stored {
		if a.ManagedBy == model.ManagedByPlatform {
			managed[keyOfAnnouncement(*a.ExternalID, a.ExternalAt)] = a
		}
	}
	drafts, err := announcementDrafts(ctx, listed, managed, newChallengeNames(challenges), newlyNamed)
	if err != nil {
		return nil, err
	}
	added := []model.Announcement{}
	seen := map[announcementKey]bool{}
	for _, draft := range drafts {
		key := keyOfAnnouncement(*draft.ExternalID, draft.ExternalAt)
		if seen[key] || headlineOf(draft) == "" {
			continue
		}
		seen[key] = true
		draft.CompetitionID, draft.PlatformURL = source.CompetitionID, source.URL
		if current, isStored := managed[key]; isStored {
			merge.steps = append(merge.steps, merge.update(current.ID, draft))
		} else {
			added = append(added, draft)
		}
	}
	if left := max(maxPlatformAnnouncements-ofPlatforms, 0); len(added) > left {
		added, merge.failure = added[:left], new(model.AnnouncementsLimitReached)
	}
	merge.planAdditions(added, newestExternalTime(managed))
	for _, id := range unlisted(managed, listed) {
		merge.steps = append(merge.steps, merge.withdraw(id))
	}
	return merge, nil
}

// planAdditions tells of those that are new on CTFd. One that is older than the newest stored one only comes into
// the newest that a sync reads because CTFd has lost a later one.
func (m *announcementMerge) planAdditions(added []model.Announcement, newest *time.Time) {
	isNew := func(a model.Announcement) bool {
		return m.isFirstSync || newest == nil || a.ExternalAt == nil || !a.ExternalAt.Before(*newest)
	}
	countNew := 0
	for _, draft := range added {
		if isNew(draft) {
			countNew++
		}
	}
	// In a list, the last one added is the newest of those with the same time.
	for _, draft := range slices.Backward(added) {
		if !m.isFirstSync && countNew == 1 && isNew(draft) {
			m.onlyNew = &draft
			continue
		}
		m.steps = append(m.steps, m.add(draft, isNew(draft)))
	}
}

func newestExternalTime(managed map[announcementKey]model.Announcement) (newest *time.Time) {
	for _, a := range managed {
		if a.ExternalAt != nil && (newest == nil || a.ExternalAt.After(*newest)) {
			newest = a.ExternalAt
		}
	}
	return newest
}

// unlisted returns those that CTFd no longer lists. An empty list says nothing: a CTFd that is being set up
// again or a proxy gives one too.
func unlisted(managed map[announcementKey]model.Announcement, listed []ctfd.Announcement) (ids []string) {
	if len(listed) == 0 {
		return nil
	}
	isListed := map[announcementKey]bool{}
	for _, remote := range listed {
		isListed[keyOfAnnouncement(remote.ID, remote.At)] = true
	}
	for key, a := range managed {
		if a.WithdrawnAt == nil && !isListed[key] {
			ids = append(ids, a.ID)
		}
	}
	slices.Sort(ids)
	return ids
}

// announcementDrafts cuts the newest announcements to size and links the challenges that they name. It searches a new
// text for all names, and an unchanged one only for those that challenges have got since the last sync.
func announcementDrafts(
	ctx context.Context, listed []ctfd.Announcement, managed map[announcementKey]model.Announcement,
	names challengeNames, newlyNamed []string,
) (drafts []model.Announcement, err error) {
	for _, remote := range listed[:min(len(listed), maxAnnouncementsOfSync)] {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		draft := model.Announcement{
			Actor: ctfdSync.author(), Version: 1, ManagedBy: model.ManagedByPlatform,
			ExternalID: &remote.ID, ExternalAt: remote.At,
		}
		title, isTitleCut := cutText(cleanLine(remote.Title, utf8.RuneCountInString(remote.Title)), maxAnnouncementTitleCharacters)
		draft.Title, draft.Text = title, remote.Text
		if len(draft.Text) > maxAnnouncementBytes {
			draft.Text = draft.Text[:lastCharacterStart(draft.Text, maxAnnouncementBytes)]
		}
		draft.Truncated = isTitleCut || len(draft.Text) < len(remote.Text)

		current, isStored := managed[keyOfAnnouncement(remote.ID, remote.At)]
		switch {
		case !isStored || isReworded(current, draft):
			draft.ChallengeIDs = names.in(draft.Title + "\n" + draft.Text)
		case !current.LinksCorrected && len(newlyNamed) > 0:
			draft.ChallengeIDs = slices.DeleteFunc(names.in(draft.Title+"\n"+draft.Text), func(id string) bool {
				return !slices.Contains(newlyNamed, id)
			})
		}
		drafts = append(drafts, draft)
	}
	return drafts, nil
}

// announcementKey tells the announcements of a platform apart, which can use an ID again.
type announcementKey struct {
	id    string
	at    int64
	hasAt bool
}

func keyOfAnnouncement(id string, at *time.Time) announcementKey {
	if at == nil {
		return announcementKey{id: id}
	}
	return announcementKey{id, at.Unix(), true}
}

// mergeAnnouncements is not done when its time is over, and the next transaction goes on.
func (s *Service) mergeAnnouncements(
	tx *store.Tx, competitionID string, merge *announcementMerge,
) (isDone bool, err error) {
	competition, err := tx.Competition(competitionID)
	if err != nil {
		return false, err
	}
	challenges, err := tx.ChallengeKeys(competitionID)
	if err != nil {
		return false, err
	}
	merge.exists = map[string]bool{}
	for _, challenge := range challenges {
		merge.exists[challenge.ID] = true
	}

	isOver := timeLimit(s.maxSyncWriteTime)
	for saved := 0; len(merge.steps) > 0; saved++ {
		if saved > 0 && isOver() {
			return false, nil
		}
		if err := merge.steps[0](tx, competition); err != nil {
			return false, err
		}
		merge.steps = merge.steps[1:]
	}
	return true, merge.finish(tx, competition)
}

// finish ends a sync that read the announcements. Its event tells each member once how many were added, also of those
// that a sync added before it broke off. Nobody is told of what was there before the first sync, and a single new one
// has a notification of its own.
func (m *announcementMerge) finish(tx *store.Tx, competition model.Competition) error {
	count := 0
	if m.onlyNew != nil {
		count = 1
	}
	total, err := tx.AddUnannouncedAnnouncements(competition.ID, count)
	if err != nil {
		return err
	}
	isTold := m.onlyNew != nil && total == 1
	if m.onlyNew != nil {
		if err := m.create(tx, competition, *m.onlyNew, !isTold); err != nil {
			return err
		}
	}
	if total > 0 {
		err := record(tx, ctfdSync, model.Event{
			TeamID: competition.TeamID, Type: model.EventAnnouncementsImported, CompetitionID: &competition.ID,
			Data: model.EventData{"count": total}, Silent: m.isFirstSync || isTold,
		})
		if err != nil {
			return err
		}
		if err := tx.ClearUnannouncedAnnouncements(competition.ID); err != nil {
			return err
		}
	}
	return tx.RecordAnnouncementsRead(competition.ID, m.namesReadAt, m.failure)
}

// add leaves the notification to finish, which counts it when it is new.
func (m *announcementMerge) add(draft model.Announcement, isNew bool) announcementStep {
	return func(tx *store.Tx, competition model.Competition) error {
		if isNew {
			if _, err := tx.AddUnannouncedAnnouncements(competition.ID, 1); err != nil {
				return err
			}
		}
		return m.create(tx, competition, draft, true)
	}
}

func (m *announcementMerge) create(
	tx *store.Tx, competition model.Competition, draft model.Announcement, isSilent bool,
) error {
	draft.ChallengeIDs = m.existing(draft.ChallengeIDs)
	draft.PublishedAt = tx.Now()
	if draft.ExternalAt != nil && draft.ExternalAt.Before(draft.PublishedAt) {
		draft.PublishedAt = *draft.ExternalAt
	}
	id, err := tx.CreateAnnouncement(draft)
	if err != nil {
		return err
	}
	draft.ID = id
	m.saved.Added++
	return recordForChallenges(tx, ctfdSync, draft, model.Event{
		TeamID: competition.TeamID, Type: model.EventAnnouncementAdded, CompetitionID: &competition.ID, Silent: isSilent,
	})
}

func (m *announcementMerge) update(id string, draft model.Announcement) announcementStep {
	return func(tx *store.Tx, competition model.Competition) error {
		current, err := tx.Announcement(id)
		if err != nil {
			return err
		}
		draft.ChallengeIDs = m.existing(draft.ChallengeIDs)
		isUpdated, err := updateSyncedAnnouncement(tx, competition, current, draft)
		if isUpdated {
			m.saved.Updated++
		}
		return err
	}
}

func (m *announcementMerge) withdraw(id string) announcementStep {
	return func(tx *store.Tx, competition model.Competition) error {
		a, err := tx.Announcement(id)
		if err != nil {
			return err
		}
		a.WithdrawnAt = new(tx.Now())
		if err := tx.UpdateAnnouncement(a); err != nil {
			return err
		}
		m.saved.Withdrawn++
		return recordAnnouncementState(tx, competition, a, "withdrawn")
	}
}

func (m *announcementMerge) existing(challengeIDs []string) []string {
	return slices.DeleteFunc(slices.Clone(challengeIDs), func(id string) bool { return !m.exists[id] })
}

// updateSyncedAnnouncement reports whether the text changed or the announcement is back. Its links follow a new text,
// and otherwise gain a challenge that appeared later, until a member corrects them.
func updateSyncedAnnouncement(
	tx *store.Tx, competition model.Competition, current, draft model.Announcement,
) (isUpdated bool, err error) {
	edited := current
	edited.Title, edited.Text, edited.Truncated, edited.WithdrawnAt = draft.Title, draft.Text, draft.Truncated, nil
	isNewText := isReworded(current, edited)
	if !current.LinksCorrected {
		linked := draft.ChallengeIDs
		if !isNewText {
			linked = append(slices.Clone(current.ChallengeIDs), without(linked, current.ChallengeIDs)...)
			linked = linked[:min(len(linked), max(maxNamedChallenges, len(current.ChallengeIDs)))]
		}
		edited.ChallengeIDs = slices.Sorted(slices.Values(linked))
	}
	isBack := current.WithdrawnAt != nil
	isRelinked := !slices.Equal(edited.ChallengeIDs, current.ChallengeIDs)
	if !isNewText && !isRelinked && !isBack && edited.Truncated == current.Truncated {
		return false, nil
	}
	if isNewText || isRelinked {
		edited.Version++
	}
	if err := tx.UpdateAnnouncement(edited); err != nil {
		return false, err
	}
	if isBack {
		if err := recordAnnouncementState(tx, competition, edited, "restored"); err != nil {
			return false, err
		}
	}
	return isNewText || isBack, recordAnnouncementEdit(tx, ctfdSync, competition, current, edited)
}

// recordAnnouncementState tells that CTFd no longer lists the announcement, or that it does again.
func recordAnnouncementState(tx *store.Tx, competition model.Competition, a model.Announcement, change string) error {
	details := model.EventData{"version": a.Version, "change": change}
	return recordAnnouncement(tx, ctfdSync, competition, a, model.EventAnnouncementEdited, details)
}

// cutText marks a cut with an ellipsis within the limit.
func cutText(text string, maxCharacters int) (cut string, isCut bool) {
	characters := []rune(text)
	if len(characters) <= maxCharacters {
		return text, false
	}
	return strings.TrimSpace(string(characters[:maxCharacters-1])) + "…", true
}

// lastCharacterStart is the last start of a character at or before the position.
func lastCharacterStart(text string, position int) int {
	for !utf8.RuneStart(text[position]) {
		position--
	}
	return position
}
