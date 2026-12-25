package service

import (
	"bytes"
	"cmp"
	"context"
	"errors"
	"fmt"
	"reflect"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"golang.org/x/text/cases"
	"golang.org/x/text/unicode/norm"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	ctfdSyncTimeout        = 2 * time.Minute
	maxHints               = 50
	maxHintTitleCharacters = 100
	maxFiles               = 100
	maxFileNameCharacters  = 255
	maxFilePathCharacters  = 500
)

// lockedName is what CTFd shows in place of the name of a locked challenge, so it matches no other challenge.
const lockedName = "???"

var (
	ErrCTFdSyncRunning   = errors.New("a sync of this competition is running")
	ErrCTFdSourceChanged = errors.New("the CTFd connection changed during the sync, so its result was discarded: sync again")
)

// SyncCTFd reports a failure of CTFd in the connection, not as an error.
func (s *Service) SyncCTFd(ctx context.Context, actor Actor, competitionID string) (synced model.CTFdSync, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		if _, err := authorizeCompetition(tx, actor, syncCTFd, competitionID); err != nil {
			return err
		}
		_, err := ctfdSource(tx, competitionID)
		return err
	})
	if err != nil {
		return model.CTFdSync{}, err
	}
	if _, running := s.syncing.LoadOrStore(competitionID, true); running {
		return model.CTFdSync{}, ErrCTFdSyncRunning
	}
	defer s.syncing.Delete(competitionID)

	err = s.whileRunning(ctx, func(ctx context.Context) error {
		if err := s.recordSyncRequest(ctx, actor, competitionID); err != nil {
			return err
		}
		synced.Result, err = s.syncCTFd(ctx, competitionID, s.store.Now())
		return err
	})
	if err != nil {
		return model.CTFdSync{}, err
	}
	synced.CTFdSource, err = s.CTFdSource(ctx, actor, competitionID)
	return synced, err
}

func (s *Service) recordSyncRequest(ctx context.Context, actor Actor, competitionID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, syncCTFd, competitionID)
		if err != nil {
			return err
		}
		return record(tx, actor, model.Event{
			TeamID: competition.TeamID, Type: model.EventCTFdSyncRequested, CompetitionID: &competitionID,
			Data: model.EventData{},
		})
	})
}

// syncCTFd returns no result when CTFd fails, and stores why. The caller holds the competition in s.syncing.
func (s *Service) syncCTFd(ctx context.Context, competitionID string, now time.Time) (*model.CTFdSyncResult, error) {
	var source model.CTFdSource
	var sealed []byte
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		if source, err = tx.CTFdSource(competitionID); err != nil {
			return err
		}
		sealed, err = tx.SealedCTFdCredential(competitionID)
		return err
	})
	if errors.Is(err, store.ErrNotFound) {
		return nil, ErrCTFdSourceNotFound
	}
	if err != nil {
		return nil, err
	}

	from, failure := s.openCTFd(source, sealed)
	var snapshot ctfd.Snapshot
	if failure == nil {
		if snapshot, failure, err = s.readCTFd(ctx, source, from); err != nil {
			return nil, err
		}
	}
	var result *model.CTFdSyncResult
	err = s.write(ctx, func(tx *store.Tx) error {
		// Every save seals the credential anew, so other bytes mean that the connection changed while CTFd answered.
		latest, err := tx.SealedCTFdCredential(competitionID)
		if err != nil {
			return err
		}
		if !bytes.Equal(latest, sealed) {
			return ErrCTFdSourceChanged
		}
		if failure != nil {
			return tx.RecordCTFdFailure(competitionID, model.CTFdFailure{At: now, Reason: failure.reason},
				retryTime(source, *failure, now))
		}
		competition, err := tx.Competition(competitionID)
		if err != nil {
			return err
		}
		if result, err = applySnapshot(tx, competition, source.URL, snapshot); err != nil {
			return err
		}
		return tx.RecordCTFdSuccess(competitionID, now, new(now.Add(syncInterval(source))))
	})
	if errors.Is(err, store.ErrNotFound) {
		return nil, ErrCTFdSourceNotFound
	}
	return result, err
}

type failedRead struct {
	reason model.CTFdFailureReason
	// retryAfter is the wait that CTFd asked for, or 0.
	retryAfter time.Duration
}

// openCTFd returns a failedRead when the server key is missing or does not fit.
func (s *Service) openCTFd(source model.CTFdSource, sealed []byte) (ctfd.Source, *failedRead) {
	if s.key == nil {
		return ctfd.Source{}, &failedRead{reason: model.CTFdKeyUnavailable}
	}
	secret, err := s.key.Open(sealed, credentialOwner(source))
	if err != nil {
		log.Error("ctfd", "open credential of competition %s failed, %v", source.CompetitionID, err)
		return ctfd.Source{}, &failedRead{reason: model.CTFdKeyUnavailable}
	}
	return ctfd.Source{URL: source.URL, Kind: ctfd.CredentialKind(source.CredentialKind), Secret: secret}, nil
}

// readCTFd returns a failedRead when CTFd fails, and an error only when the server does.
func (s *Service) readCTFd(
	ctx context.Context, source model.CTFdSource, from ctfd.Source,
) (ctfd.Snapshot, *failedRead, error) {
	limited, cancel := context.WithTimeout(ctx, ctfdSyncTimeout)
	defer cancel()
	snapshot, err := s.ctfd.Snapshot(limited, from)
	switch failure, isFailure := errors.AsType[*ctfd.Error](err); {
	case err == nil:
		return snapshot, nil, nil
	case ctx.Err() != nil:
		return ctfd.Snapshot{}, nil, ctx.Err()
	case isFailure:
		log.Warn("ctfd", "sync of competition %s failed, %v", source.CompetitionID, failure)
		return ctfd.Snapshot{}, &failedRead{model.CTFdFailureReason(failure.Reason), failure.RetryAfter}, nil
	case errors.Is(err, context.DeadlineExceeded):
		log.Warn("ctfd", "sync of competition %s took longer than %s", source.CompetitionID, ctfdSyncTimeout)
		return ctfd.Snapshot{}, &failedRead{reason: model.CTFdFailureReason(ctfd.Unreachable)}, nil
	}
	return ctfd.Snapshot{}, nil, err
}

// applySnapshot touches only challenges that CTFd manages, and only the fields that CTFd owns,
// except that it moves a challenge to solved when CTFd first reports it solved.
func applySnapshot(
	tx *store.Tx, competition model.Competition, address string, snapshot ctfd.Snapshot,
) (*model.CTFdSyncResult, error) {
	challenges, err := tx.ChallengesWithoutFindings(competition.ID)
	if err != nil {
		return nil, err
	}
	managed, ofTeam := map[int64]model.Challenge{}, map[string][]model.Challenge{}
	// previous holds the challenges that this CTFd managed before, by the ID that they had.
	previous := map[int64]model.Challenge{}
	addToTeam := func(challenge model.Challenge) {
		if key := nameKey(challenge.Name); key != lockedName {
			ofTeam[key] = append(ofTeam[key], challenge)
		}
	}
	for _, challenge := range challenges {
		switch {
		case challenge.CTFdID != nil:
			managed[*challenge.CTFdID] = challenge
		case challenge.PreviousCTFdID != nil && sameCTFd(challenge.PreviousCTFdURL, address):
			previous[*challenge.PreviousCTFdID] = challenge
		default:
			addToTeam(challenge)
		}
	}
	listed, onCTFd := map[int64]bool{}, map[string]int{}
	returning := map[int64]model.Challenge{}
	for _, remote := range snapshot.Challenges {
		if listed[remote.ID] {
			continue
		}
		listed[remote.ID] = true
		_, exists := managed[remote.ID]
		challenge, hadID := previous[remote.ID]
		if !exists && hadID && canReturn(challenge, remote) {
			returning[remote.ID] = challenge
			continue
		}
		onCTFd[nameKey(remoteName(remote))]++
	}
	for id, challenge := range previous {
		if _, returns := returning[id]; !returns {
			addToTeam(challenge)
		}
	}

	result := &model.CTFdSyncResult{Skipped: snapshot.Skipped}
	done := map[int64]bool{}
	changedPoints := 0
	for _, remote := range snapshot.Challenges {
		if done[remote.ID] {
			continue
		}
		done[remote.ID] = true
		current, exists := managed[remote.ID]
		candidates := ofTeam[nameKey(remoteName(remote))]
		fromOtherCTFd := false
		challenge, returns := returning[remote.ID]
		if returns {
			candidates = []model.Challenge{challenge}
		}
		switch {
		case exists:
		case len(candidates) == 0 || !returns && (len(candidates) > 1 || onCTFd[nameKey(remoteName(remote))] > 1):
			if err := importChallenge(tx, competition, remote); err != nil {
				return nil, err
			}
			result.Added++
			continue
		default:
			fromOtherCTFd = !sameCTFd(candidates[0].PreviousCTFdURL, address)
			if current, err = linkChallenge(tx, ctfdSync, candidates[0], remote.ID, address); err != nil {
				return nil, err
			}
			result.Linked++
		}
		updated, err := updateChallenge(tx, current, remote, fromOtherCTFd)
		if err != nil {
			return nil, err
		}
		if exists && updated {
			result.Updated++
		}
		if exists && !reflect.DeepEqual(current.Points, withRemote(current, remote).Points) {
			changedPoints++
		}
	}
	for id, challenge := range managed {
		if listed[id] || challenge.MissingOnCTFdSince != nil {
			continue
		}
		missing := challenge
		missing.MissingOnCTFdSince = new(tx.Now())
		if _, err := saveManagedChallenge(tx, ctfdSync, challenge, missing); err != nil {
			return nil, err
		}
		result.Missing++
	}
	if changedPoints == 0 {
		return result, nil
	}
	// Dynamic scoring changes the points of many challenges with every solve.
	return result, record(tx, ctfdSync, model.Event{
		TeamID: competition.TeamID, Type: model.EventPointsChanged, CompetitionID: &competition.ID,
		Data: model.EventData{"count": changedPoints},
	})
}

// canReturn takes the names into account, because another event at the address can have another challenge under the ID.
func canReturn(challenge model.Challenge, remote ctfd.Challenge) bool {
	stored, listed := nameKey(challenge.Name), nameKey(remoteName(remote))
	return stored == listed || stored == lockedName || listed == lockedName
}

// nameKey is equal for names that differ only in case, in the form of their characters or in the space around them.
func nameKey(name string) string {
	return cases.Fold().String(norm.NFKC.String(strings.TrimSpace(name)))
}

// linkChallenge keeps everything of the challenge. The update that follows writes what CTFd shows as a revision.
// What the challenge has of CTFd counts only at the address that it left: there a solve is not new.
func linkChallenge(
	tx *store.Tx, actor Actor, challenge model.Challenge, ctfdID int64, address string,
) (model.Challenge, error) {
	if err := tx.ClearPreviousCTFdID(challenge.CompetitionID, ctfdID); err != nil {
		return model.Challenge{}, err
	}
	if err := tx.LinkChallengeToCTFd(challenge.ID, ctfdID); err != nil {
		return model.Challenge{}, err
	}
	challenge.CTFdID, challenge.ManagedBy, challenge.PreviousCTFdID = &ctfdID, model.ManagedByCTFd, nil
	if sameCTFd(challenge.PreviousCTFdURL, address) {
		challenge.SolvedOnCTFd = challenge.SolvedOnPreviousCTFd
	}
	challenge.PreviousCTFdURL, challenge.SolvedOnPreviousCTFd = "", false
	if err := tx.UpdateChallenge(challenge); err != nil {
		return model.Challenge{}, err
	}
	linked := model.EventData{"ctfd_id": ctfdID}
	return challenge, recordChallenge(tx, actor, challenge, model.EventChallengeLinked, linked)
}

// withRemote returns the challenge with what CTFd shows of it. CTFd shows only the list entry of a locked challenge.
func withRemote(challenge model.Challenge, remote ctfd.Challenge) model.Challenge {
	challenge.Name = remoteName(remote)
	challenge.Category = cleanLine(remote.Category, maxCategoryCharacters)
	challenge.Points = new(min(max(remote.Points, 0), maxPoints))
	challenge.Locked, challenge.SolvedOnCTFd, challenge.MissingOnCTFdSince = remote.Locked, remote.Solved, nil
	if detail := remote.Detail; detail != nil {
		challenge.Description = cutBytes(detail.Description, maxMarkdownBytes)
		challenge.Connection = cleanLine(detail.Connection, maxConnectionCharacters)
		challenge.Hints, challenge.Files = remoteHints(challenge.Hints, detail.Hints), remoteFiles(detail.Files)
	}
	return challenge
}

// remoteName is the name that the challenge gets here, which is the one to compare with.
func remoteName(remote ctfd.Challenge) string {
	name := cleanLine(remote.Name, maxChallengeNameCharacters)
	if !strings.ContainsFunc(name, isVisible) {
		return fmt.Sprintf("#%d", remote.ID)
	}
	return name
}

func importChallenge(tx *store.Tx, competition model.Competition, remote ctfd.Challenge) error {
	challenge := model.Challenge{TeamID: competition.TeamID, CompetitionID: competition.ID, Version: 1}
	challenge.CTFdID, challenge.State, challenge.StateSince = &remote.ID, model.StateOpen, tx.Now()
	challenge = withRemote(challenge, remote)
	if err := tx.ClearPreviousCTFdID(competition.ID, remote.ID); err != nil {
		return err
	}
	id, err := tx.CreateChallenge(challenge)
	if err != nil {
		return err
	}
	challenge.ID = id
	if err := tx.AddRevision(id, []string{}, ctfdSync.author(), tx.Now()); err != nil {
		return err
	}
	added := model.EventData{"name": challenge.Name}
	if err := recordChallenge(tx, ctfdSync, challenge, model.EventChallengeAdded, added); err != nil {
		return err
	}
	if !remote.Solved {
		return nil
	}
	return moveToSolved(tx, challenge)
}

// updateChallenge reports whether it wrote an event about the challenge.
// The hints of a challenge that comes from another CTFd are not the hints of this one, whatever their IDs.
func updateChallenge(
	tx *store.Tx, current model.Challenge, remote ctfd.Challenge, fromOtherCTFd bool,
) (bool, error) {
	edited := withRemote(current, remote)
	if fromOtherCTFd {
		edited.Hints = []model.Hint{}
		if remote.Detail != nil {
			edited.Hints = remoteHints(nil, remote.Detail.Hints)
		}
	}
	if reflect.DeepEqual(current, edited) {
		return false, nil
	}
	recorded, err := saveManagedChallenge(tx, ctfdSync, current, edited)
	if err != nil {
		return false, err
	}
	// A challenge that someone moved out of solved stays where it is.
	if !remote.Solved || current.SolvedOnCTFd || current.State == model.StateSolved {
		return recorded, nil
	}
	return true, moveToSolved(tx, current)
}

func moveToSolved(tx *store.Tx, challenge model.Challenge) error {
	return changeState(tx, ctfdSync, challenge, model.StateSolved, "")
}

// saveManagedChallenge adds a revision when the organizer changed the challenge, and none for a hint that the team
// unlocked. It reports whether it wrote an event.
func saveManagedChallenge(
	tx *store.Tx, actor Actor, current, edited model.Challenge,
) (recorded bool, err error) {
	revised := revisedFields(current, edited)
	if hintsRevised(current.Hints, edited.Hints) {
		revised = append(revised, "hints")
	}
	revised = append(revised, fileChanges(current.Files, edited.Files)...)
	if len(revised) > 0 {
		edited.Version++
	}
	if err := tx.UpdateChallenge(edited); err != nil {
		return false, err
	}
	if len(revised) > 0 {
		if err := tx.AddRevision(edited.ID, revised, actor.author(), tx.Now()); err != nil {
			return false, err
		}
	}

	changed := syncedChanges(current, edited)
	if len(changed) > 0 {
		updated := model.EventData{"version": edited.Version, "changed": changed}
		if err := recordChallenge(tx, actor, edited, model.EventChallengeUpdated, updated); err != nil {
			return false, err
		}
	}
	unlocked := unlockedHints(current.Hints, edited.Hints)
	if len(unlocked) == 0 {
		return len(changed) > 0, nil
	}
	if err := tx.CopyHintsToRevision(edited.ID); err != nil {
		return false, err
	}
	return true, recordChallenge(tx, actor, edited, model.EventHintsUnlocked, model.EventData{"hints": unlocked})
}

// syncedChanges leaves out the points, which get one event for the whole sync.
func syncedChanges(current, edited model.Challenge) model.EventData {
	changed := changedFields([]fieldChange{
		{"name", current.Name, edited.Name},
		{"category", current.Category, edited.Category},
		{"connection", current.Connection, edited.Connection},
		{"locked", current.Locked, edited.Locked},
		{"missing_on_ctfd", current.MissingOnCTFdSince != nil, edited.MissingOnCTFdSince != nil},
	})
	// The revisions keep the text.
	if current.Description != edited.Description {
		changed["description"] = model.EventData{}
	}
	if hintsRevised(current.Hints, edited.Hints) {
		changed["hints"] = model.EventData{}
	}
	if len(fileChanges(current.Files, edited.Files)) > 0 {
		changed["files"] = model.EventData{}
	}
	return changed
}

// remoteHints keeps the content that an earlier sync read, because another account may not have unlocked the hint.
func remoteHints(current []model.Hint, remote []ctfd.Hint) []model.Hint {
	known := map[int64]*string{}
	for _, hint := range current {
		known[hint.ID] = hint.Content
	}
	hints := []model.Hint{}
	for _, hint := range remote[:min(len(remote), maxHints)] {
		content := known[hint.ID]
		if hint.Content != nil {
			content = new(cutBytes(*hint.Content, maxMarkdownBytes))
		}
		hints = append(hints, model.Hint{
			ID: hint.ID, Title: cleanLine(hint.Title, maxHintTitleCharacters), Cost: hint.Cost, Content: content,
		})
	}
	slices.SortFunc(hints, func(a, b model.Hint) int { return cmp.Compare(a.ID, b.ID) })
	return hints
}

func remoteFiles(remote []ctfd.File) []model.File {
	files := []model.File{}
	for _, file := range remote[:min(len(remote), maxFiles)] {
		files = append(files, model.File{
			Name: cleanLine(file.Name, maxFileNameCharacters), Path: cleanLine(file.Path, maxFilePathCharacters),
		})
	}
	slices.SortFunc(files, func(a, b model.File) int { return cmp.Compare(a.Path, b.Path) })
	return files
}

// hintsRevised tells a change by the organizer from content that appears with an unlock.
func hintsRevised(before, after []model.Hint) bool {
	if len(before) != len(after) {
		return true
	}
	for i, hint := range after {
		old := before[i]
		if old.ID != hint.ID || old.Title != hint.Title || old.Cost != hint.Cost {
			return true
		}
		if old.Content != nil && (hint.Content == nil || *old.Content != *hint.Content) {
			return true
		}
	}
	return false
}

func unlockedHints(before, after []model.Hint) (ids []int64) {
	if hintsRevised(before, after) {
		return nil
	}
	for i, hint := range after {
		if before[i].Content == nil && hint.Content != nil {
			ids = append(ids, hint.ID)
		}
	}
	return ids
}

// fileChanges names each file that was added, removed or moved to another path.
func fileChanges(before, after []model.File) (changes []string) {
	paths := map[string]int{}
	for _, file := range before {
		paths[file.Path]--
	}
	for _, file := range after {
		paths[file.Path]++
	}
	for _, file := range append(append([]model.File{}, before...), after...) {
		if change := "file:" + file.Name; paths[file.Path] != 0 && !slices.Contains(changes, change) {
			changes = append(changes, change)
		}
	}
	return changes
}

func cutBytes(text string, maxBytes int) string {
	text = strings.ToValidUTF8(text, "")
	for len(text) > maxBytes {
		_, size := utf8.DecodeLastRuneInString(text)
		text = text[:len(text)-size]
	}
	return text
}
