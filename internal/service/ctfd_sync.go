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

	"golang.org/x/text/cases"
	"golang.org/x/text/unicode/norm"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/outbound"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	ctfdSyncTimeout = 2 * time.Minute
	// Each requested sync can hold maxSyncDownloadBytes of files that no quota counts yet.
	maxRequestedSyncs       = 4
	maxRequestedSyncsOfTeam = 2
	// Other writes wait for a transaction, so a sync that takes longer goes on in another one.
	maxSyncWriteTime = 150 * time.Millisecond
	// The notifications of a transaction are added after its time is checked.
	maxSyncWriteChallenges = 10
	maxHints               = 50
	maxHintTitleCharacters = 100
	maxFiles               = 100
	maxFileNameCharacters  = 255
	maxFilePathCharacters  = 500
)

// lockedName is what CTFd shows in place of the name of a locked challenge, so it matches no other challenge.
const lockedName = "???"

var (
	ErrCTFdSyncRunning  = errors.New("a sync of this competition is running")
	ErrTooManyCTFdSyncs = fmt.Errorf("the server runs at most %d requested syncs at a time, and %d of one team: try again later",
		maxRequestedSyncs, maxRequestedSyncsOfTeam)
	ErrCTFdSourceChanged = errors.New("the CTFd connection changed during the sync, which then stopped: sync again")
)

// SyncCTFd reports a failure of CTFd in the connection, not as an error.
func (s *Service) SyncCTFd(ctx context.Context, actor Actor, competitionID string) (synced model.PlatformSync, err error) {
	var competition model.Competition
	err = s.store.Read(ctx, func(tx *store.Tx) (err error) {
		if competition, err = authorizeCompetition(tx, actor, syncCTFd, competitionID); err != nil {
			return err
		}
		_, err = ctfdSource(tx, competitionID)
		return err
	})
	if err != nil {
		return model.PlatformSync{}, err
	}
	if !s.syncsOfTeams.acquire(competition.TeamID, maxRequestedSyncsOfTeam) {
		return model.PlatformSync{}, ErrTooManyCTFdSyncs
	}
	defer s.syncsOfTeams.release(competition.TeamID)
	select {
	case s.requestedSyncs <- struct{}{}:
		defer func() { <-s.requestedSyncs }()
	default:
		return model.PlatformSync{}, ErrTooManyCTFdSyncs
	}
	if _, running := s.syncing.LoadOrStore(competitionID, true); running {
		return model.PlatformSync{}, ErrCTFdSyncRunning
	}
	defer s.syncing.Delete(competitionID)

	err = s.whileRunning(ctx, func(ctx context.Context) error {
		if err := s.recordSyncRequest(ctx, actor, competitionID); err != nil {
			return err
		}
		synced.Result, err = s.syncCTFd(ctx, competitionID, s.store.Now(), requestedDownloads)
		return err
	})
	if err != nil {
		return model.PlatformSync{}, err
	}
	synced.PlatformConnection, err = s.CTFdSource(ctx, actor, competitionID)
	return synced, err
}

func (s *Service) recordSyncRequest(ctx context.Context, actor Actor, competitionID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, err := authorizeCompetition(tx, actor, syncCTFd, competitionID)
		if err != nil {
			return err
		}
		return record(tx, actor, model.Event{
			TeamID: competition.TeamID, Type: model.EventPlatformSyncRequested, CompetitionID: &competitionID,
			Data: model.EventData{},
		})
	})
}

// syncCTFd returns no result when CTFd fails, and stores why. The caller holds the competition in s.syncing.
func (s *Service) syncCTFd(
	ctx context.Context, competitionID string, now time.Time, policy downloadPolicy,
) (*model.PlatformSyncResult, error) {
	var source model.PlatformConnection
	var sealed []byte
	var competition model.Competition
	err := s.store.Read(ctx, func(tx *store.Tx) (err error) {
		if source, err = tx.CTFdSource(competitionID); err != nil {
			return err
		}
		if competition, err = tx.Competition(competitionID); err != nil {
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

	// Reading CTFd stops with the competition. What follows checks the connection in its transaction.
	lasting, stop := s.whileCompetitionLasts(ctx, competition.TeamID, competitionID)
	defer stop()
	from, failure := s.openCTFd(source, sealed)
	var snapshot ctfd.Snapshot
	if failure == nil {
		if snapshot, failure, err = s.readCTFd(lasting, source, from); err != nil {
			return nil, goneAsNoSource(lasting, err)
		}
	}
	downloads, err := s.downloadFiles(lasting, source, from, snapshot, now, policy)
	if err != nil {
		return nil, goneAsNoSource(lasting, err)
	}
	defer func() {
		downloads.discard()
		// Even content that got a version can have lost it since, and nobody removes it while the sync holds it.
		s.removeUnusedContent(ctx, downloads.committed())
	}()
	pictures, err := s.downloadPictures(lasting, source, from, snapshot, now, policy, downloads.rateLimited)
	if err != nil {
		return nil, goneAsNoSource(lasting, err)
	}
	defer func() {
		pictures.discard()
		s.removeUnusedContent(ctx, pictures.committed())
	}()
	var solves []ctfd.Solve
	// pause is why this sync asks CTFd for nothing more.
	var pause *ctfd.Error
	if downloads.rateLimited {
		pause = &ctfd.Error{Reason: ctfd.RateLimited}
	}
	if failure == nil && pause == nil {
		var refused *ctfd.Error
		if solves, refused, err = s.readSolves(lasting, source, from, snapshot, policy); err != nil {
			return nil, goneAsNoSource(lasting, err)
		}
		if refused != nil {
			downloads.retryAfter = max(downloads.retryAfter, refused.RetryAfter)
			if refused.IsAboutServer() {
				pause = refused
			}
		}
	}
	announcements := announcementReading{failure: pause}
	if failure == nil && pause == nil {
		if announcements, err = s.readAnnouncements(lasting, source, from, snapshot); err != nil {
			return nil, goneAsNoSource(lasting, err)
		}
		if refused := announcements.failure; refused != nil {
			downloads.retryAfter = max(downloads.retryAfter, refused.RetryAfter)
		}
	}
	// No writer waits while the content reaches its place.
	if err := s.files.CommitAll(append(downloads.uploads(), pictures.uploads()...)); err != nil {
		return nil, fmt.Errorf("commit files, %w", err)
	}

	merge := &snapshotMerge{
		address: source.URL, snapshot: snapshot, solves: solves, downloads: downloads, pictures: pictures, now: now, interval: syncInterval(source),
		done: map[string]bool{}, returned: map[string]bool{}, keepsID: map[string]bool{},
		result: &model.PlatformSyncResult{Skipped: snapshot.Skipped},
	}
	for isDone := false; !isDone && err == nil; {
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
				isDone = true
				return tx.RecordCTFdFailure(competitionID, model.PlatformFailure{At: now, Reason: failure.reason},
					retryTime(source, *failure, now))
			}
			competition, err := tx.Competition(competitionID)
			if err != nil {
				return err
			}
			if isDone, err = s.mergeSnapshot(tx, competition, merge); err != nil || !isDone {
				return err
			}
			if err := saveSolves(tx, competition, merge.solves); err != nil {
				return err
			}
			missingSince, err := filesMissingSince(tx, source, now, policy)
			if err != nil {
				return err
			}
			return tx.RecordCTFdSuccess(competitionID, now, new(nextSync(source, downloads, now)), missingSince)
		})
	}
	if err == nil && failure == nil {
		merge.result.Announcements, err = s.saveAnnouncements(ctx, source, sealed, announcements)
	}
	if errors.Is(err, store.ErrNotFound) {
		return nil, ErrCTFdSourceNotFound
	}
	if err != nil || failure != nil {
		return nil, err
	}
	if len(downloads.committed()) > 0 {
		s.ReadStoredImages()
	}
	return merge.result, nil
}

// filesMissingSince starts the time for the missing files again with each requested sync.
func filesMissingSince(
	tx *store.Tx, source model.PlatformConnection, now time.Time, policy downloadPolicy,
) (since *time.Time, err error) {
	misses, err := tx.MissesCTFdFiles(source.CompetitionID)
	switch {
	case err != nil || !misses:
		return nil, err
	case source.FilesMissingSince == nil || policy.requested:
		return &now, nil
	}
	return source.FilesMissingSince, nil
}

func nextSync(source model.PlatformConnection, downloads fileDownloads, now time.Time) time.Time {
	switch {
	case downloads.retryAfter > 0:
		return now.Add(max(syncInterval(source), min(downloads.retryAfter, maxRetryAfter)))
	case downloads.unfinished:
		return now
	}
	return now.Add(syncInterval(source))
}

type failedRead struct {
	reason model.CTFdFailureReason
	// retryAfter is the wait that CTFd asked for, or 0.
	retryAfter time.Duration
}

// openCTFd returns a failedRead when the server key is missing or does not fit.
func (s *Service) openCTFd(source model.PlatformConnection, sealed []byte) (ctfd.Source, *failedRead) {
	if s.key == nil {
		return ctfd.Source{}, &failedRead{reason: model.CTFdKeyUnavailable}
	}
	secret, err := s.key.Open(sealed, credentialOwner(source))
	if err != nil {
		log.Error("sync", "open credential of competition %s failed, %v", source.CompetitionID, err)
		return ctfd.Source{}, &failedRead{reason: model.CTFdKeyUnavailable}
	}
	return ctfd.Source{
		URL: source.URL, Kind: ctfd.CredentialKind(source.CredentialKind), Secret: secret, Answered: &outbound.Addresses{},
	}, nil
}

// readCTFd returns a failedRead when CTFd fails, and an error only when the server does.
func (s *Service) readCTFd(
	ctx context.Context, source model.PlatformConnection, from ctfd.Source,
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
		log.Warn("sync", "sync of competition %s failed with %s, %v",
			source.CompetitionID, log.Public(failure.Reason), failure)
		return ctfd.Snapshot{}, &failedRead{model.CTFdFailureReason(failure.Reason), failure.RetryAfter}, nil
	case errors.Is(err, context.DeadlineExceeded):
		log.Warn("sync", "sync of competition %s took longer than %s", source.CompetitionID, ctfdSyncTimeout)
		return ctfd.Snapshot{}, &failedRead{reason: model.CTFdFailureReason(ctfd.Unreachable)}, nil
	}
	return ctfd.Snapshot{}, nil, err
}

// snapshotMerge is a snapshot on its way into the database, in one transaction or several.
type snapshotMerge struct {
	address   string
	snapshot  ctfd.Snapshot
	solves    []ctfd.Solve
	downloads fileDownloads
	pictures  pictureDownloads
	now       time.Time
	interval  time.Duration
	// done holds the IDs that a transaction has saved, and returned those of them that took their challenge back.
	done, returned map[string]bool
	// keepsID holds the challenges whose names differ from CTFd's and that no transaction has to compare again.
	keepsID map[string]bool
	result  *model.PlatformSyncResult
}

// mergeSnapshot touches only challenges that CTFd manages, and only the fields that CTFd owns,
// except that it moves a challenge to solved when CTFd first reports it solved.
// It is not done when its time is over, and the next transaction goes on with the challenges as they are then.
func (s *Service) mergeSnapshot(
	tx *store.Tx, competition model.Competition, merge *snapshotMerge,
) (isDone bool, err error) {
	address, snapshot, result := merge.address, merge.snapshot, merge.result
	addedBefore := result.Added
	storage, err := s.teamStorage(tx, competition.TeamID)
	if err != nil {
		return false, err
	}
	files := &syncedFileWriter{storage: storage, syncedAt: merge.now, interval: merge.interval}
	challenges, err := tx.ChallengeKeys(competition.ID)
	if err != nil {
		return false, err
	}
	isOver := timeLimit(s.maxSyncWriteTime)
	challenges, isDone, err = unlinkReplaced(tx, challenges, merge, isOver)
	if err != nil || !isDone {
		return false, err
	}
	managed, ofTeam := map[string]store.ChallengeKey{}, map[string][]store.ChallengeKey{}
	// previous holds the challenges that this CTFd managed before, by the ID that they had.
	previous := map[string]store.ChallengeKey{}
	addToTeam := func(challenge store.ChallengeKey) {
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
	listed, onCTFd := map[string]bool{}, map[string]int{}
	returning := map[string]store.ChallengeKey{}
	for _, remote := range snapshot.Challenges {
		if listed[remote.ID] {
			continue
		}
		listed[remote.ID] = true
		if merge.returned[remote.ID] {
			continue
		}
		_, exists := managed[remote.ID]
		challenge, hadID := previous[remote.ID]
		if !exists && hadID && namesAgree(challenge, remote) {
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

	changedPoints, saved := 0, 0
	for _, remote := range snapshot.Challenges {
		if merge.done[remote.ID] {
			continue
		}
		if saved > 0 && (saved == maxSyncWriteChallenges || isOver()) {
			isDone = false
			break
		}
		saved++
		merge.done[remote.ID] = true
		found, exists := managed[remote.ID]
		candidates := ofTeam[nameKey(remoteName(remote))]
		fromOtherCTFd := false
		challenge, returns := returning[remote.ID]
		if returns {
			merge.returned[remote.ID] = true
			candidates = []store.ChallengeKey{challenge}
		}
		switch {
		case exists:
		case len(candidates) == 0 || !returns && (len(candidates) > 1 || onCTFd[nameKey(remoteName(remote))] > 1):
			id, err := importChallenge(tx, competition, remote, files, merge.downloads)
			if err != nil {
				return false, err
			}
			if _, err := savePictures(tx, storage, id, remote.ID, merge.pictures, merge.now, merge.interval); err != nil {
				return false, err
			}
			result.Added++
			continue
		default:
			found = candidates[0]
			fromOtherCTFd = !sameCTFd(found.PreviousCTFdURL, address)
		}
		current, err := tx.ChallengeWithoutFindings(found.ID)
		if err != nil {
			return false, err
		}
		if !exists {
			if current, err = linkChallenge(tx, ctfdSync, current, remote.ID, address); err != nil {
				return false, err
			}
			result.Linked++
		}
		updated, err := updateChallenge(tx, current, remote, fromOtherCTFd, files, merge.downloads)
		if err != nil {
			return false, err
		}
		// The same relative address leads to other pictures on another CTFd.
		if fromOtherCTFd {
			if err := tx.DeletePictures(current.ID); err != nil {
				return false, err
			}
		}
		pictured, err := savePictures(tx, storage, current.ID, remote.ID, merge.pictures, merge.now, merge.interval)
		if err != nil {
			return false, err
		}
		if pictured > 0 && !updated {
			if err := recordChallenge(tx, ctfdSync, current, model.EventChallengeUpdated, model.EventData{
				"changed": model.EventData{"pictures": model.EventData{}},
			}); err != nil {
				return false, err
			}
		}
		if exists && updated {
			result.Updated++
		}
		if exists && !reflect.DeepEqual(current.Points, withRemote(current, remote).Points) {
			changedPoints++
		}
	}
	for id, found := range managed {
		if !isDone {
			break
		}
		if listed[id] || found.IsMissing {
			continue
		}
		if saved > 0 && isOver() {
			isDone = false
			break
		}
		saved++
		challenge, err := tx.ChallengeWithoutFindings(found.ID)
		if err != nil {
			return false, err
		}
		missing := challenge
		missing.MissingOnCTFdSince = new(tx.Now())
		if _, err := saveManagedChallenge(tx, ctfdSync, challenge, missing, nil); err != nil {
			return false, err
		}
		result.Missing++
	}
	unannounced, err := tx.AddUnannouncedChallenges(competition.ID, result.Added-addedBefore)
	if err != nil {
		return false, err
	}
	if isDone && unannounced > 0 {
		if err := recordSyncedCount(tx, competition, model.EventChallengesImported, unannounced); err != nil {
			return false, err
		}
		if err := tx.ClearUnannouncedChallenges(competition.ID); err != nil {
			return false, err
		}
	}
	if changedPoints == 0 {
		return isDone, nil
	}
	// Dynamic scoring changes the points of many challenges with every solve.
	return isDone, recordSyncedCount(tx, competition, model.EventPointsChanged, changedPoints)
}

func recordSyncedCount(tx *store.Tx, competition model.Competition, change model.EventType, count int) error {
	return record(tx, ctfdSync, model.Event{
		TeamID: competition.TeamID, Type: change, CompetitionID: &competition.ID, Data: model.EventData{"count": count},
	})
}

// timeLimit returns a function that reports whether the limit has passed.
func timeLimit(limit time.Duration) (isOver func() bool) {
	start := time.Now()
	return func() bool { return time.Since(start) > limit }
}

// unlinkReplaced hands a challenge to the team when CTFd has another one under its ID, and returns the challenges as
// they are then. CTFd on SQLite gives the ID of the newest challenge to the next one after it was deleted.
// Without the details of the listed one it leaves both to a later sync. It is not done when its time is over.
func unlinkReplaced(
	tx *store.Tx, challenges []store.ChallengeKey, merge *snapshotMerge, isOver func() bool,
) (after []store.ChallengeKey, isDone bool, err error) {
	remotes := map[string]ctfd.Challenge{}
	for _, remote := range merge.snapshot.Challenges {
		remotes[remote.ID] = remote
	}
	compared := 0
	for i, key := range challenges {
		if key.CTFdID == nil {
			continue
		}
		remote, isListed := remotes[*key.CTFdID]
		if !isListed || namesAgree(key, remote) || merge.keepsID[key.ID] {
			continue
		}
		if compared > 0 && isOver() {
			return nil, false, nil
		}
		compared++
		challenge, err := tx.ChallengeWithoutFindings(key.ID)
		if err != nil {
			return nil, false, err
		}
		isSame, err := isRenamed(tx, challenge, remote)
		if err != nil {
			return nil, false, err
		}
		if isSame || remote.Detail == nil {
			merge.keepsID[key.ID] = true
			merge.done[remote.ID] = !isSame
			continue
		}
		if err := tx.UnlinkChallengeFromCTFd(key.ID, merge.address); err != nil {
			return nil, false, err
		}
		if err := tx.DeleteCTFdSolve(key.ID); err != nil {
			return nil, false, err
		}
		data := model.EventData{"external_id": remote.ID}
		if err := recordChallenge(tx, ctfdSync, challenge, model.EventChallengeUnlinked, data); err != nil {
			return nil, false, err
		}
		challenges[i].CTFdID, challenges[i].PreviousCTFdURL, challenges[i].IsMissing = nil, merge.address, false
	}
	return challenges, true, nil
}

// isRenamed tells a challenge with a new name from another one that has its ID. In doubt it is another one:
// a member can link the two again, but nobody can take apart the work on two challenges.
func isRenamed(tx *store.Tx, challenge model.Challenge, remote ctfd.Challenge) (bool, error) {
	if isBlank, err := isBlankChallenge(tx, challenge); err != nil || isBlank {
		return isBlank && (remote.Solved || !challenge.SolvedOnCTFd), err
	}
	if remote.Detail == nil {
		return false, nil
	}
	files, err := tx.FilesOfOrganizers(challenge.ID)
	if err != nil {
		return false, err
	}
	hasFiles, listed := false, remoteFiles(remote.Detail.Files)
	for _, a := range files {
		if a.CTFdPath == nil {
			continue
		}
		// CTFd gives every upload a path of its own.
		if slices.ContainsFunc(listed, func(f ctfd.File) bool { return f.Path == *a.CTFdPath }) {
			return true, nil
		}
		hasFiles = hasFiles || !a.Removed
	}
	// Challenges with different files can share a text such as "See the attachment".
	if hasFiles && len(listed) > 0 {
		return false, nil
	}
	shown := withRemote(challenge, remote)
	text := cmp.Or(challenge.Description, challenge.Connection)
	return text != "" && text == cmp.Or(shown.Description, shown.Connection), nil
}

// namesAgree is also true when CTFd hides one of the names. An ID alone is not enough, because CTFd can give it to
// another challenge, and another event at the address can have one under it.
func namesAgree(challenge store.ChallengeKey, remote ctfd.Challenge) bool {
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
	tx *store.Tx, actor Actor, challenge model.Challenge, ctfdID, address string,
) (model.Challenge, error) {
	if err := tx.ClearPreviousCTFdID(challenge.CompetitionID, ctfdID); err != nil {
		return model.Challenge{}, err
	}
	if err := tx.LinkChallengeToCTFd(challenge.ID, ctfdID); err != nil {
		return model.Challenge{}, err
	}
	challenge.CTFdID, challenge.ManagedBy, challenge.PreviousCTFdID = &ctfdID, model.ManagedByPlatform, nil
	if sameCTFd(challenge.PreviousCTFdURL, address) {
		challenge.SolvedOnCTFd = challenge.SolvedOnPreviousCTFd
	}
	challenge.PreviousCTFdURL, challenge.SolvedOnPreviousCTFd = "", false
	if err := tx.UpdateChallenge(challenge); err != nil {
		return model.Challenge{}, err
	}
	linked := model.EventData{"external_id": ctfdID}
	return challenge, recordChallenge(tx, actor, challenge, model.EventChallengeLinked, linked)
}

// withRemote returns the challenge with what CTFd shows of it. CTFd shows only the list entry of a locked challenge,
// which can hide the name, category and points, and never tells that the challenge is solved.
func withRemote(challenge model.Challenge, remote ctfd.Challenge) model.Challenge {
	isAnonymized := remote.Locked && remote.Name == lockedName
	if isNew := challenge.Name == ""; isNew || !isAnonymized {
		challenge.Name = remoteName(remote)
		challenge.Category = cleanLine(remote.Category, maxCategoryCharacters)
		challenge.Points = new(min(max(remote.Points, 0), maxPoints))
	}
	challenge.SolvedOnCTFd = remote.Solved || remote.Locked && challenge.SolvedOnCTFd
	challenge.Locked, challenge.MissingOnCTFdSince = remote.Locked, nil
	if detail := remote.Detail; detail != nil {
		challenge.Author = cleanLine(detail.Author, maxAuthorCharacters)
		challenge.Description = detail.Description
		challenge.Connection = cleanLine(detail.Connection, maxConnectionCharacters)
		challenge.Hints = remoteHints(challenge.Hints, detail.Hints)
	}
	return challenge
}

// remoteName is the name that the challenge gets here, which is the one to compare with.
func remoteName(remote ctfd.Challenge) string {
	name := cleanLine(remote.Name, maxChallengeNameCharacters)
	if !strings.ContainsFunc(name, isVisible) {
		return "#" + remote.ID
	}
	return name
}

func importChallenge(
	tx *store.Tx, competition model.Competition, remote ctfd.Challenge, files *syncedFileWriter, downloads fileDownloads,
) (id string, err error) {
	challenge := model.Challenge{TeamID: competition.TeamID, CompetitionID: competition.ID, Version: 1}
	challenge.CTFdID, challenge.State, challenge.StateSince = &remote.ID, model.StateOpen, tx.Now()
	challenge = withRemote(challenge, remote)
	if err := tx.ClearPreviousCTFdID(competition.ID, remote.ID); err != nil {
		return "", err
	}
	id, err = tx.CreateChallenge(challenge)
	if err != nil {
		return "", err
	}
	challenge.ID = id
	if remote.Detail != nil {
		if _, err := files.saveFiles(tx, challenge, syncedFiles(tx, remote, downloads), false); err != nil {
			return "", err
		}
	}
	if err := tx.AddRevision(id, []string{}, ctfdSync.author(), tx.Now()); err != nil {
		return "", err
	}
	added := model.EventData{"name": challenge.Name}
	if err := recordChallenge(tx, ctfdSync, challenge, model.EventChallengeAdded, added); err != nil {
		return "", err
	}
	if !remote.Solved {
		return id, nil
	}
	return id, moveToSolved(tx, challenge)
}

// updateChallenge reports whether it wrote an event about the challenge.
// The hints of a challenge that comes from another CTFd are not the hints of this one, whatever their IDs.
func updateChallenge(
	tx *store.Tx, current model.Challenge, remote ctfd.Challenge, fromOtherCTFd bool, files *syncedFileWriter, downloads fileDownloads,
) (bool, error) {
	edited := withRemote(current, remote)
	if fromOtherCTFd {
		edited.Hints = []model.Hint{}
		if remote.Detail != nil {
			edited.Hints = remoteHints(nil, remote.Detail.Hints)
		}
	}
	var fileChanges []string
	if remote.Detail != nil {
		var err error
		fileChanges, err = files.saveFiles(tx, current, syncedFiles(tx, remote, downloads), fromOtherCTFd)
		if err != nil {
			return false, err
		}
	}
	if reflect.DeepEqual(current, edited) && len(fileChanges) == 0 {
		return false, nil
	}
	recorded, err := saveManagedChallenge(tx, ctfdSync, current, edited, fileChanges)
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

// saveManagedChallenge adds a revision when the organizer changed the challenge, and none for the content of a hint
// that CTFd did not show before. The files are saved already, and fileChanges names those that changed. It reports whether it wrote an event.
func saveManagedChallenge(
	tx *store.Tx, actor Actor, current, edited model.Challenge, fileChanges []string,
) (recorded bool, err error) {
	revised := revisedFields(current, edited)
	if hintsRevised(current.Hints, edited.Hints) {
		revised = append(revised, "hints")
	}
	revised = append(revised, fileChanges...)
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
	if len(fileChanges) > 0 {
		changed["files"] = model.EventData{}
	}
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

// syncedChanges leaves out the files, and the points, which get one event for the whole sync.
func syncedChanges(current, edited model.Challenge) model.EventData {
	changed := changedFields([]fieldChange{
		{"name", current.Name, edited.Name},
		{"category", current.Category, edited.Category},
		{"author", current.Author, edited.Author},
		{"connection", current.Connection, edited.Connection},
		{"locked", current.Locked, edited.Locked},
		{"missing_on_platform", current.MissingOnCTFdSince != nil, edited.MissingOnCTFdSince != nil},
	})
	// The revisions keep the text.
	if current.Description != edited.Description {
		changed["description"] = model.EventData{}
	}
	if hintsRevised(current.Hints, edited.Hints) {
		changed["hints"] = model.EventData{}
	}
	return changed
}

// remoteHints keeps the content that an earlier sync read, because another account may not have unlocked the hint.
func remoteHints(current []model.Hint, remote []ctfd.Hint) []model.Hint {
	hints := []model.Hint{}
	for _, hint := range remote[:min(len(remote), maxHints)] {
		hints = append(hints, model.Hint{
			ID: hint.ID, Title: cleanLine(hint.Title, maxHintTitleCharacters), Cost: hint.Cost, Content: hint.Content,
		})
	}
	hints = withStoredHintContent(hints, current)
	slices.SortFunc(hints, func(a, b model.Hint) int { return model.CompareExternalIDs(a.ID, b.ID) })
	return hints
}

// hintsRevised tells a change by the organizer from content that appears with an unlock or the end of the CTF.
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

func unlockedHints(before, after []model.Hint) (ids []string) {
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

func goneAsNoSource(lasting context.Context, err error) error {
	if errors.Is(context.Cause(lasting), errCompetitionDeleted) {
		return ErrCTFdSourceNotFound
	}
	return err
}
