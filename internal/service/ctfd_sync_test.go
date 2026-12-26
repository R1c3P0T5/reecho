package service

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
)

// syncedTeam is a team whose competition is connected to a made-up CTFd.
type syncedTeam struct {
	*Service
	captain     Actor
	teamID      string
	competition model.Competition
	ctfd        *ctfdtest.Server
}

// comment makes the captain one who has worked on the challenge.
func (s syncedTeam) comment(t *testing.T, challengeID string) {
	t.Helper()
	if _, err := s.AddComment(t.Context(), s.captain, challengeID, nil, "Looked at it"); err != nil {
		t.Fatal(err)
	}
}

func newSyncedTeam(t *testing.T, challenges ...ctfdtest.Challenge) syncedTeam {
	t.Helper()
	team := syncedTeam{Service: openEmptyService(t), ctfd: newCTFd(t, challenges...)}
	team.captain = addUser(t, team.Service, "captain")
	team.teamID = addTeam(t, team.Service, team.captain)
	team.competition = addCompetition(t, team.Service, team.captain, team.teamID)
	// A slow machine would split a sync into several transactions, with their events interleaved.
	team.maxSyncWriteTime = time.Hour
	if _, err := team.SetCTFdSource(t.Context(), team.captain, team.competition.ID, tokenInput(team.ctfd)); err != nil {
		t.Fatal(err)
	}
	return team
}

func (s syncedTeam) sync(t *testing.T) model.PlatformSync {
	t.Helper()
	synced, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	// The removals read the clock, which a test may replace after the sync.
	s.removals.Wait()
	return synced
}

func (s syncedTeam) challenge(t *testing.T, name string) model.Challenge {
	t.Helper()
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, summary := range board.Challenges {
		if summary.Name != name {
			continue
		}
		challenge, _, err := s.Challenge(t.Context(), s.captain, summary.ID)
		if err != nil {
			t.Fatal(err)
		}
		return challenge
	}
	t.Fatalf("the board has no challenge %q", name)
	return model.Challenge{}
}

// eventTypes lists the events after since as "type by actor".
func (s syncedTeam) eventTypes(t *testing.T, since int64) (types []string) {
	t.Helper()
	for _, event := range eventsAfter(t, s.Service, s.captain, s.teamID, since) {
		types = append(types, fmt.Sprintf("%s by %s%s", event.Type, event.Actor.User.Name, event.Actor.System))
	}
	return types
}

func (s syncedTeam) lastSeq(t *testing.T) int64 {
	t.Helper()
	page, err := s.TeamEvents(t.Context(), s.captain, s.teamID, "", 0, 1000)
	if err != nil {
		t.Fatal(err)
	}
	return page.Cursor
}

func resultIs(synced model.PlatformSync, want model.PlatformSyncResult) bool {
	return synced.Result != nil && *synced.Result == want
}

func baseChallenges() []ctfdtest.Challenge {
	return []ctfdtest.Challenge{
		{
			ID: 1, Name: "Baby pwn", Category: "pwn", Value: 500, Description: "Overflow the buffer.",
			Author: "alice", Connection: "nc pwn.example 1337", Files: []string{"/files/0a1b2c/baby-pwn.tar.gz"},
		},
		{ID: 2, Name: "Warm-up", Category: "misc", Value: 50, Author: "bob", Description: "Read the rules.", Solved: true},
		{ID: 3, Name: "RSA", Category: "crypto", Value: 200, Description: "Factor it."},
		{ID: 4, Name: "Sequel", Category: "pwn", Value: 500, Description: "Overflow it again.", Locked: true},
	}
}

func TestSyncKeepsTeamFields(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	first := s.sync(t)
	if first.Result == nil || !resultIs(first, model.PlatformSyncResult{Added: 4}) || first.OpenedChallenges != 3 {
		t.Fatalf("the first sync gave %+v with %d opened challenges", first.Result, first.OpenedChallenges)
	}
	pwn, warmUp := s.challenge(t, "Baby pwn"), s.challenge(t, "Warm-up")
	if pwn.ManagedBy != model.ManagedByPlatform || pwn.Author != "alice" || pwn.Description != "Overflow the buffer." || pwn.Connection != "nc pwn.example 1337" ||
		*pwn.Points != 500 || len(pwn.Attachments) != 1 || *pwn.Attachments[0].CTFdPath != "/files/0a1b2c/baby-pwn.tar.gz" || pwn.Version != 1 {
		t.Errorf("the imported challenge is %+v", pwn)
	}
	if warmUp.State != model.StateSolved || !warmUp.SolvedOnCTFd {
		t.Errorf("the challenge that CTFd shows as solved is %s", warmUp.State)
	}
	if locked := s.challenge(t, "???"); !locked.Locked || locked.Description != "" {
		t.Errorf("the locked challenge is %+v", locked)
	}

	if _, err := s.MoveChallenge(t.Context(), s.captain, pwn.ID, model.StateOpen, "doing", "trying ret2libc"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.MoveChallenge(t.Context(), s.captain, warmUp.ID, model.StateSolved, model.StateOpen, ""); err != nil {
		t.Fatal(err)
	}
	changed := baseChallenges()
	changed[0].Description, changed[0].Value = "Overflow the buffer. The binary changed.", 480
	changed[1].Value = 40
	changed[3].Locked = false
	s.ctfd.SetChallenges(changed[0], changed[1], changed[3])
	before := s.lastSeq(t)

	if second := s.sync(t); !resultIs(second, model.PlatformSyncResult{Updated: 2, Missing: 1}) {
		t.Errorf("the second sync gave %+v", second.Result)
	}
	pwn = s.challenge(t, "Baby pwn")
	if pwn.Description != changed[0].Description || *pwn.Points != 480 || pwn.Version != 2 {
		t.Errorf("the changed challenge is %+v", pwn)
	}
	if pwn.State != "doing" || pwn.StateNote != "trying ret2libc" {
		t.Errorf("the sync changed the state: %s %q", pwn.State, pwn.StateNote)
	}
	if warmUp = s.challenge(t, "Warm-up"); warmUp.State != model.StateOpen {
		t.Errorf("the sync moved a challenge back to %s after the team moved it out", warmUp.State)
	}
	if rsa := s.challenge(t, "RSA"); rsa.MissingOnCTFdSince == nil || rsa.Description != "Factor it." {
		t.Errorf("the challenge that CTFd no longer lists is %+v", rsa)
	}
	if sequel := s.challenge(t, "Sequel"); sequel.Locked || sequel.Description != "Overflow it again." {
		t.Errorf("the unlocked challenge is %+v", sequel)
	}
	got := s.eventTypes(t, before)
	want := []string{
		"platform_sync_requested by captain", "challenge_updated by sync", "challenge_updated by sync",
		"challenge_updated by sync", "points_changed by sync",
	}
	if !slices.Equal(got, want) {
		t.Errorf("the second sync wrote %q, want %q", got, want)
	}

	before = s.lastSeq(t)
	if third := s.sync(t); !resultIs(third, model.PlatformSyncResult{}) {
		t.Errorf("a sync without changes on CTFd gave %+v", third.Result)
	}
	if got := s.eventTypes(t, before); !slices.Equal(got, []string{"platform_sync_requested by captain"}) {
		t.Errorf("a sync without changes on CTFd wrote %q", got)
	}
	s.ctfd.SetChallenges(changed...)
	s.sync(t)
	if rsa := s.challenge(t, "RSA"); rsa.MissingOnCTFdSince != nil {
		t.Error("a challenge that CTFd lists again is still missing")
	}

	if writes := s.ctfd.Writes(); len(writes) > 0 {
		t.Errorf("the syncs sent %v to CTFd", writes)
	}
	events, err := json.Marshal(eventsAfter(t, s.Service, s.captain, s.teamID, 0))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(events), ctfdtest.Token) {
		t.Error("the events hold the token")
	}
}

// CTFd names a challenge ??? and lists it as unsolved while a prerequisite is unsolved, even one that the team solved.
func TestRelockedChallengeKeepsItsFields(t *testing.T) {
	t.Parallel()
	onCTFd := baseChallenges()
	s := newSyncedTeam(t, onCTFd...)
	s.sync(t)
	known := s.challenge(t, "Warm-up")
	if _, err := s.MoveChallenge(t.Context(), s.captain, known.ID, model.StateSolved, model.StateOpen, ""); err != nil {
		t.Fatal(err)
	}

	onCTFd[1].Locked = true
	s.ctfd.SetChallenges(onCTFd...)
	s.sync(t)
	locked, _, err := s.Challenge(t.Context(), s.captain, known.ID)
	if err != nil {
		t.Fatal(err)
	}
	if locked.Name != "Warm-up" || locked.Category != "misc" || *locked.Points != 50 || locked.Version != known.Version {
		t.Errorf("the challenge that CTFd locked again is %q in %q with %d points and version %d",
			locked.Name, locked.Category, *locked.Points, locked.Version)
	}
	if !locked.Locked || !locked.SolvedOnCTFd {
		t.Errorf("the challenge that CTFd locked again has locked %t and solved %t", locked.Locked, locked.SolvedOnCTFd)
	}

	onCTFd[1].Locked, onCTFd[1].Value = false, 40
	s.ctfd.SetChallenges(onCTFd...)
	s.sync(t)
	if opened := s.challenge(t, "Warm-up"); opened.Locked || *opened.Points != 40 || opened.State != model.StateOpen {
		t.Errorf("the challenge that CTFd opened again has %d points and is %s", *opened.Points, opened.State)
	}
}

// CTFd on SQLite gives the ID of the newest deleted challenge to the next one.
func TestReusedCTFdIDIsAnotherChallenge(t *testing.T) {
	t.Parallel()
	old := ctfdtest.Challenge{ID: 5, Name: "Old", Value: 100, Description: "Read the heap.", Solved: true}
	locked := old
	locked.Locked, locked.Solved = true, false
	other := ctfdtest.Challenge{ID: 5, Name: "Other", Value: 100, Description: "Read the stack.", Files: []string{"/files/9f/stack"}}
	for between, onCTFd := range map[string][]ctfdtest.Challenge{
		"no sync": nil, "missing": {{ID: 1, Name: "First"}}, "locked": {locked},
	} {
		s := newSyncedTeam(t, old)
		s.sync(t)
		id := s.challenge(t, "Old").ID
		s.comment(t, id)
		if onCTFd != nil {
			s.ctfd.SetChallenges(onCTFd...)
			s.sync(t)
		}
		s.ctfd.SetChallenges(other)
		seq := s.lastSeq(t)
		s.sync(t)

		added := s.challenge(t, "Other")
		if added.ID == id || added.State != model.StateOpen || added.CTFdID == nil || *added.CTFdID != "5" {
			t.Errorf("%s: the other challenge is %+v", between, added)
		}
		kept := s.challenge(t, "Old")
		if kept.ID != id || kept.ManagedBy != model.ManagedByTeam || kept.Description != "Read the heap." {
			t.Errorf("%s: the replaced challenge is %+v", between, kept)
		}
		if types := s.eventTypes(t, seq); !slices.Contains(types, "challenge_unlinked by sync") {
			t.Errorf("%s: the events are %q", between, types)
		}
		// Those who worked there have to learn that the work is no longer on the challenge of CTFd.
		if got := unreadTypes(t, s.Service, s.captain); !slices.Contains(got, model.EventChallengeUnlinked) {
			t.Errorf("%s: the commenter is told of %q", between, got)
		}

		// Created again under the next ID, the replaced challenge is the one with its name.
		again := old
		again.ID, again.Solved = 6, false
		s.ctfd.SetChallenges(other, again)
		if synced := s.sync(t); !resultIs(synced, model.PlatformSyncResult{Linked: 1}) {
			t.Errorf("%s: the sync after the replaced challenge was created again gave %+v", between, synced.Result)
		}
	}
}

func TestRenamedChallengeStaysOne(t *testing.T) {
	t.Parallel()
	onCTFd := []ctfdtest.Challenge{
		{ID: 1, Name: "Heap", Description: "Read the heap."},
		{ID: 2, Name: "Stack", Description: "Read the stack.", Files: []string{"/files/9f/stack"}},
		{ID: 3, Name: "Pipe", Connection: "nc pipe.example 1337"},
		{ID: 4, Name: "Sequel", Locked: true, Previewed: true},
	}
	s := newSyncedTeam(t, onCTFd...)
	s.sync(t)
	ids := map[string]string{}
	for _, challenge := range onCTFd {
		ids[challenge.Name] = s.challenge(t, challenge.Name).ID
	}
	for _, name := range []string{"Heap", "Stack", "Pipe"} {
		s.comment(t, ids[name])
	}

	for i := range onCTFd {
		onCTFd[i].Name += " 2"
	}
	onCTFd[1].Description, onCTFd[3].Locked = "Read the stack of the new binary.", false
	s.ctfd.SetChallenges(onCTFd...)
	if synced := s.sync(t); !resultIs(synced, model.PlatformSyncResult{Updated: 4}) {
		t.Errorf("the sync after the renames gave %+v", synced.Result)
	}
	for name, id := range ids {
		if renamed := s.challenge(t, name+" 2"); renamed.ID != id {
			t.Errorf("%q became another challenge under its new name", name)
		}
	}
}

func TestRenamedChallengeWaitsForItsDetails(t *testing.T) {
	t.Parallel()
	renamed := ctfdtest.Challenge{ID: 1, Name: "Heap 2", Description: "Read the heap."}
	// A sync that can read no challenge fails as a whole.
	readable := ctfdtest.Challenge{ID: 2, Name: "Stack"}
	previewed := renamed
	previewed.Locked, previewed.Previewed = true, true
	for name, onCTFd := range map[string]ctfdtest.Challenge{"failed": renamed, "locked": previewed} {
		s := newSyncedTeam(t, ctfdtest.Challenge{ID: 1, Name: "Heap", Description: "Read the heap."}, readable)
		s.sync(t)
		id := s.challenge(t, "Heap").ID
		claimWork(t, s.Service, s.captain, id, "Reading the binary")

		s.ctfd.SetChallenges(onCTFd, readable)
		s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
			isDetail := strings.HasSuffix(r.URL.Path, "/challenges/1")
			if isDetail {
				w.WriteHeader(http.StatusInternalServerError)
			}
			return isDetail
		})
		s.syncOnSchedule(t)
		if kept := s.challenge(t, "Heap"); kept.ManagedBy != model.ManagedByPlatform {
			t.Errorf("%s: without its details the renamed challenge left CTFd", name)
		}

		s.ctfd.Override(nil)
		s.ctfd.SetChallenges(renamed, readable)
		s.syncOnSchedule(t)
		if read := s.challenge(t, "Heap 2"); read.ID != id || len(read.Claims) != 1 {
			t.Errorf("%s: the renamed challenge is another one with %d claims", name, len(read.Claims))
		}
	}
}

func TestSameTextWithOtherFilesIsAnotherChallenge(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, ctfdtest.Challenge{ID: 1, Name: "Heap", Description: "See the attachment.", Files: []string{"/files/9f/chall.zip"}})
	s.sync(t)
	id := s.challenge(t, "Heap").ID
	claimWork(t, s.Service, s.captain, id, "Reading the binary")
	s.ctfd.SetChallenges(ctfdtest.Challenge{ID: 1, Name: "Stack", Description: "See the attachment.", Files: []string{"/files/a0/chall.zip"}})
	if synced := s.sync(t); !resultIs(synced, model.PlatformSyncResult{Added: 1}) {
		t.Errorf("the sync gave %+v, want 1 added", synced.Result)
	}
	if s.challenge(t, "Stack").ID == id {
		t.Error("the other challenge took over the work")
	}
}

func TestUnlockedHintAddsNoRevision(t *testing.T) {
	t.Parallel()
	hinted := ctfdtest.Challenge{
		ID: 1, Name: "RSA", Category: "crypto", Value: 200,
		Hints: []ctfdtest.Hint{{ID: 7, Title: "Size", Cost: 50, Content: "The primes are close."}},
	}
	s := newSyncedTeam(t, hinted)
	s.sync(t)
	if rsa := s.challenge(t, "RSA"); len(rsa.Hints) != 1 || rsa.Hints[0].Content != nil || rsa.Hints[0].Cost != 50 {
		t.Fatalf("the locked hint is %+v", rsa.Hints)
	}

	hinted.Hints[0].Unlocked = true
	s.ctfd.SetChallenges(hinted)
	before := s.lastSeq(t)
	s.sync(t)
	rsa := s.challenge(t, "RSA")
	if rsa.Version != 1 || rsa.Hints[0].Content == nil || *rsa.Hints[0].Content != "The primes are close." {
		t.Errorf("after the unlock the challenge has version %d and hints %+v", rsa.Version, rsa.Hints)
	}
	if got := s.eventTypes(t, before); !slices.Equal(got, []string{"platform_sync_requested by captain", "hints_unlocked by sync"}) {
		t.Errorf("the unlock wrote %q", got)
	}

	// Another account has not unlocked the hint, and the organizer renames it.
	hinted.Hints[0].Unlocked, hinted.Hints[0].Title = false, "Size of the primes"
	s.ctfd.SetChallenges(hinted)
	s.sync(t)
	rsa = s.challenge(t, "RSA")
	if rsa.Version != 2 || rsa.Hints[0].Content == nil || rsa.Hints[0].Title != "Size of the primes" {
		t.Errorf("after the rename the challenge has version %d and hints %+v", rsa.Version, rsa.Hints)
	}
}

func TestOnlySyncEditsManagedChallenge(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.sync(t)
	pwn := s.challenge(t, "Baby pwn")
	edit := model.ChallengeEdit{Version: pwn.Version, Description: new("Ours now.")}
	if _, err := s.EditChallenge(t.Context(), s.captain, pwn.ID, edit); !errors.Is(err, ErrManagedByCTFd) {
		t.Errorf("an edit of a challenge that CTFd manages got %v", err)
	}

	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.EditChallenge(t.Context(), s.captain, pwn.ID, edit); err != nil {
		t.Errorf("an edit after the connection is gone got %v", err)
	}
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(s.ctfd)); err != nil {
		t.Fatal(err)
	}
	// The locked challenge went with the connection.
	if again := s.sync(t); !resultIs(again, model.PlatformSyncResult{Added: 1, Linked: 3}) {
		t.Errorf("the sync after a new connection gave %+v, so the board has every challenge twice", again.Result)
	}
}

func TestReconnectKeepsSolvedStateAndHints(t *testing.T) {
	t.Parallel()
	hinted := func(unlocked bool) []ctfdtest.Challenge {
		return []ctfdtest.Challenge{
			{ID: 1, Name: "RSA", Hints: []ctfdtest.Hint{{ID: 7, Title: "Offset", Content: "It is 72.", Unlocked: unlocked}}},
			{ID: 2, Name: "Warm-up", Solved: true},
			{ID: 3, Name: "two\tparts"},
			{ID: 4, Name: strings.Repeat("x", 400)},
			{ID: 5, Name: "\u202e"},
		}
	}
	s := newSyncedTeam(t, hinted(true)...)
	s.sync(t)
	warmUp := s.challenge(t, "Warm-up")
	if _, err := s.MoveChallenge(t.Context(), s.captain, warmUp.ID, model.StateSolved, model.StateOpen, ""); err != nil {
		t.Fatal(err)
	}
	reconnect := func(to *ctfdtest.Server) model.PlatformSync {
		if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
			t.Fatal(err)
		}
		// An edit by a person must not forget what CTFd reported.
		unlinked := s.challenge(t, "Warm-up")
		edit := model.ChallengeEdit{Version: unlinked.Version, Description: new("Ours for now.")}
		if _, err := s.EditChallenge(t.Context(), s.captain, unlinked.ID, edit); err != nil {
			t.Fatal(err)
		}
		if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(to)); err != nil {
			t.Fatal(err)
		}
		return s.sync(t)
	}

	// Another account of the same CTFd has not unlocked the hint.
	s.ctfd.SetChallenges(hinted(false)...)
	if again := reconnect(s.ctfd); !resultIs(again, model.PlatformSyncResult{Linked: 5}) {
		t.Errorf("the sync after the reconnect gave %+v, so a name that Reecho changed was not matched", again.Result)
	}
	if warmUp = s.challenge(t, "Warm-up"); warmUp.State != model.StateOpen || !warmUp.SolvedOnCTFd {
		t.Errorf("the challenge that a person moved out of solved is %s after the reconnect", warmUp.State)
	}
	if hint := s.challenge(t, "RSA").Hints[0]; hint.Content == nil || *hint.Content != "It is 72." {
		t.Errorf("the reconnect lost the content of the hint: %+v", hint)
	}

	other := newCTFd(t, hinted(false)...)
	if moved := reconnect(other); !resultIs(moved, model.PlatformSyncResult{Linked: 5}) {
		t.Errorf("the sync with another CTFd gave %+v", moved.Result)
	}
	if hint := s.challenge(t, "RSA").Hints[0]; hint.Content != nil {
		t.Errorf("a locked hint of another CTFd shows %q", *hint.Content)
	}

	// A third CTFd has the challenge without hints: the ones that go are a change like any other.
	before := s.challenge(t, "RSA").Version
	bare := hinted(false)
	bare[0].Hints = nil
	reconnect(newCTFd(t, bare...))
	if rsa := s.challenge(t, "RSA"); len(rsa.Hints) != 0 || rsa.Version != before+1 {
		t.Errorf("after the link without hints the challenge has %d hints and version %d, want none and %d", len(rsa.Hints), rsa.Version, before+1)
	}
	if warmUp = s.challenge(t, "Warm-up"); warmUp.State != model.StateSolved {
		t.Errorf("the challenge that another CTFd reports as solved is %s", warmUp.State)
	}
}

func (s syncedTeam) add(t *testing.T, name string) model.Challenge {
	t.Helper()
	draft := model.Challenge{CompetitionID: s.competition.ID, Description: "Ours."}
	draft.Name = name
	created, err := s.CreateChallenge(t.Context(), s.captain, draft)
	if err != nil {
		t.Fatal(err)
	}
	return created
}

func TestSyncLinksChallengeByName(t *testing.T) {
	t.Parallel()
	onCTFd := append(baseChallenges(),
		ctfdtest.Challenge{ID: 5, Name: "Twin", Category: "web", Value: 100},
		ctfdtest.Challenge{ID: 6, Name: "twin", Category: "web", Value: 100})
	s := newSyncedTeam(t, onCTFd...)
	pwn, rsa := s.add(t, "BABY PWN"), s.add(t, "ＲＳＡ")
	s.add(t, "warm-up")
	s.add(t, "WARM-UP")
	s.add(t, "Twin")
	if _, err := s.MoveChallenge(t.Context(), s.captain, pwn.ID, model.StateOpen, model.StateClosed, "later"); err != nil {
		t.Fatal(err)
	}
	seq := s.lastSeq(t)

	want := model.PlatformSyncResult{Added: 4, Linked: 2}
	if first := s.sync(t); !resultIs(first, want) {
		t.Fatalf("the sync gave %+v, want %+v", first.Result, want)
	}
	linked, _, err := s.Challenge(t.Context(), s.captain, pwn.ID)
	if err != nil {
		t.Fatal(err)
	}
	if linked.ManagedBy != model.ManagedByPlatform || linked.Name != "Baby pwn" || linked.Description != "Overflow the buffer." ||
		*linked.Points != 500 || linked.Version != 2 {
		t.Errorf("the linked challenge is %+v", linked)
	}
	revision, err := s.ChallengeRevision(t.Context(), s.captain, pwn.ID, 0)
	if err != nil || revision.Author != "alice" {
		t.Errorf("the version of the linked challenge has the author %q, %v", revision.Author, err)
	}
	if linked.State != model.StateClosed || linked.StateNote != "later" {
		t.Errorf("the linked challenge lost its state: %+v", linked)
	}
	if got, _, err := s.Challenge(t.Context(), s.captain, rsa.ID); err != nil || got.ManagedBy != model.ManagedByPlatform {
		t.Errorf("the challenge with a name in another Unicode form is %+v, %v", got, err)
	}
	if types := s.eventTypes(t, seq); !slices.Contains(types, "challenge_linked by sync") {
		t.Errorf("the events of the sync are %v", types)
	}
	if again := s.sync(t); !resultIs(again, model.PlatformSyncResult{}) {
		t.Errorf("the second sync gave %+v", again.Result)
	}
}

// An announcement is not work on a challenge: it must neither block the link nor be lost with the duplicate.
func TestLinkKeepsAnnouncementsOfDuplicate(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	ours, spare := s.add(t, "warm-up"), s.add(t, "WARM-UP")
	s.sync(t)
	imported := s.challenge(t, "Warm-up")
	all := addAnnouncement(t, s.Service, s.captain, s.competition.ID, "Restarted", ours.ID, spare.ID, imported.ID)
	one := addAnnouncement(t, s.Service, s.captain, s.competition.ID, "New port", imported.ID)

	linked, err := s.LinkChallengeToCTFd(t.Context(), s.captain, ours.ID, "2")
	if err != nil {
		t.Fatal(err)
	}
	var about []string
	for _, a := range linked.Announcements {
		about = append(about, a.ID)
	}
	if want := []string{one.ID, all.ID}; !slices.Equal(about, want) {
		t.Errorf("the linked challenge has the announcements %q, want %q", about, want)
	}
}

func TestLinkReplacesUnchangedDuplicate(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	ours, spare := s.add(t, "warm-up"), s.add(t, "WARM-UP")
	if _, err := s.MoveChallenge(t.Context(), s.captain, ours.ID, model.StateOpen, model.StateClosed, "later"); err != nil {
		t.Fatal(err)
	}
	s.sync(t)
	imported, pwn := s.challenge(t, "Warm-up"), s.challenge(t, "Baby pwn")

	for _, refused := range []struct {
		challenge string
		ctfdID    string
		want      error
	}{
		{pwn.ID, "2", ErrAlreadyManagedByCTFd},
		{ours.ID, "99", ErrCTFdChallengeNotFound},
	} {
		if _, err := s.LinkChallengeToCTFd(t.Context(), s.captain, refused.challenge, refused.ctfdID); !errors.Is(err, refused.want) {
			t.Errorf("the link to %s got %v, want %v", refused.ctfdID, err, refused.want)
		}
	}
	s.comment(t, pwn.ID)
	if _, err := s.LinkChallengeToCTFd(t.Context(), s.captain, spare.ID, "1"); !errors.Is(err, ErrCTFdDuplicateInUse) {
		t.Errorf("the link in place of a challenge with a comment got %v", err)
	}
	saveFlag(t, s.Service, s.captain, s.challenge(t, "RSA").ID, "EOF{primes}")
	if _, err := s.LinkChallengeToCTFd(t.Context(), s.captain, spare.ID, "3"); !errors.Is(err, ErrCTFdDuplicateInUse) {
		t.Errorf("the link in place of a challenge with a flag got %v", err)
	}
	saveFlag(t, s.Service, s.captain, ours.ID, "EOF{rules}")

	linked, err := s.LinkChallengeToCTFd(t.Context(), s.captain, ours.ID, "2")
	if err != nil {
		t.Fatal(err)
	}
	if linked.ID != ours.ID || linked.ManagedBy != model.ManagedByPlatform || linked.Name != "Warm-up" ||
		linked.Author != "bob" || linked.Description != "Read the rules." || *linked.Points != 50 || linked.Version != 2 {
		t.Errorf("the linked challenge is %+v", linked)
	}
	if len(linked.Flags) != 1 || linked.Flags[0].Status != model.FlagUnsubmitted {
		t.Errorf("the linked challenge has the flags %+v", linked.Flags)
	}
	if linked.State != model.StateSolved || !linked.SolvedOnCTFd {
		t.Errorf("the linked challenge that CTFd shows as solved is %s", linked.State)
	}
	if _, _, err := s.Challenge(t.Context(), s.captain, imported.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("the challenge that the sync added got %v after the link", err)
	}
	if after := s.sync(t); !resultIs(after, model.PlatformSyncResult{}) {
		t.Errorf("the sync after the link gave %+v", after.Result)
	}
}

func TestNameConflicts(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, append(baseChallenges(),
		ctfdtest.Challenge{ID: 5, Name: "Straße"}, ctfdtest.Challenge{ID: 6, Name: "STRASSE"})...)
	conflicts := func() []model.PlatformNameConflict {
		t.Helper()
		overview, err := s.CTFdOverview(t.Context(), s.captain, s.competition.ID)
		if err != nil {
			t.Fatal(err)
		}
		return overview.NameConflicts
	}
	first, second := s.add(t, "strasse"), s.add(t, "ＲＳＡ")
	s.add(t, "???")
	if found := conflicts(); found == nil || len(found) != 0 {
		t.Errorf("before the sync the conflicts are %+v", found)
	}
	third := s.add(t, "rsa")
	s.sync(t)

	found := map[string][]string{}
	for _, conflict := range conflicts() {
		slices.Sort(conflict.CTFdIDs)
		found[conflict.ChallengeID] = conflict.CTFdIDs
	}
	want := map[string][]string{first.ID: {"5", "6"}, second.ID: {"3"}, third.ID: {"3"}}
	if !reflect.DeepEqual(found, want) {
		t.Errorf("the conflicts are %v, want %v", found, want)
	}

	if _, err := s.LinkChallengeToCTFd(t.Context(), s.captain, second.ID, "3"); err != nil {
		t.Fatal(err)
	}
	for _, challenge := range []model.Challenge{first, third} {
		if _, err := s.MoveChallenge(t.Context(), s.captain, challenge.ID, model.StateOpen, model.StateClosed, "Twice"); err != nil {
			t.Fatal(err)
		}
	}
	if left := conflicts(); len(left) != 0 {
		t.Errorf("after a link and closing the others the conflicts are %+v", left)
	}
}

func TestLinkKeepsToItsCompetition(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.sync(t)
	other, err := s.CreateCompetition(t.Context(), s.captain, model.Competition{TeamID: s.teamID, Handle: "next", Name: "Next"})
	if err != nil {
		t.Fatal(err)
	}
	draft := model.Challenge{CompetitionID: other.ID}
	draft.Name = "RSA"
	elsewhere, err := s.CreateChallenge(t.Context(), s.captain, draft)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.LinkChallengeToCTFd(t.Context(), s.captain, elsewhere.ID, "3"); !errors.Is(err, ErrCTFdChallengeNotFound) {
		t.Errorf("the link to a CTFd challenge of another competition got %v", err)
	}
}

func TestFailedSyncKeepsChallenges(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.sync(t)
	respond := func(status int, paths ...string) func(http.ResponseWriter, *http.Request) bool {
		return func(w http.ResponseWriter, r *http.Request) bool {
			if len(paths) > 0 && !slices.Contains(paths, r.URL.Path) {
				return false
			}
			w.Header().Set("Content-Type", "text/html")
			w.WriteHeader(status)
			_, _ = w.Write([]byte(ctfdtest.Refusal))
			return true
		}
	}
	for _, failing := range []struct {
		override func(http.ResponseWriter, *http.Request) bool
		want     model.CTFdFailureReason
	}{
		{respond(http.StatusForbidden, "/api/v1/challenges"), "forbidden"},
		{respond(http.StatusForbidden), "forbidden"},
		{respond(http.StatusUnauthorized), "credential_rejected"},
		{respond(http.StatusBadGateway), "server_error"},
		{respond(http.StatusOK), "unexpected_response"},
		{respond(http.StatusTooManyRequests, "/api/v1/challenges/3"), "rate_limited"},
		{respond(http.StatusForbidden, "/api/v1/users/me"), "forbidden"},
	} {
		s.ctfd.Override(failing.override)
		synced := s.sync(t)
		if synced.Result != nil || synced.LastFailure == nil || synced.LastFailure.Reason != failing.want {
			t.Errorf("a failing CTFd gave %+v and %+v, want %s", synced.Result, synced.LastFailure, failing.want)
		}
		if synced.LastSuccessAt == nil {
			t.Error("a failure erased the last success")
		}
	}
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, challenge := range board.Challenges {
		if challenge.MissingOnCTFdSince != nil || challenge.ManagedBy != model.ManagedByPlatform {
			t.Errorf("a failed sync changed %s", challenge.Name)
		}
	}

	s.ctfd.Override(respond(http.StatusInternalServerError, "/api/v1/challenges/3"))
	if synced := s.sync(t); synced.Result == nil || synced.Result.Skipped != 1 || synced.LastFailure != nil {
		t.Errorf("one challenge that CTFd fails to show gave %+v and %+v", synced.Result, synced.LastFailure)
	}
	if rsa := s.challenge(t, "RSA"); rsa.Description != "Factor it." || rsa.MissingOnCTFdSince != nil {
		t.Errorf("the skipped challenge is %+v", rsa)
	}

	s.ctfd.Override(nil)
	if synced := s.sync(t); synced.Result == nil || synced.LastFailure != nil {
		t.Errorf("after CTFd recovered the sync gave %+v and %+v", synced.Result, synced.LastFailure)
	}
}

func TestSyncDiscardsReplacedSource(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	other := newCTFd(t, ctfdtest.Challenge{ID: 1, Name: "Elsewhere"})
	started, release := block(t, s.ctfd)
	done := make(chan error, 1)
	go func() {
		_, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID)
		done <- err
	}()
	<-started
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(other)); err != nil {
		t.Fatal(err)
	}
	release()
	if err := <-done; !errors.Is(err, ErrCTFdSourceChanged) {
		t.Errorf("a sync whose connection was replaced got %v", err)
	}
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil || len(board.Challenges) != 0 {
		t.Errorf("the board has %d challenges of the replaced connection, %v", len(board.Challenges), err)
	}
	source, err := s.CTFdSource(t.Context(), s.captain, s.competition.ID)
	if err != nil || source.LastSuccessAt != nil || source.LastFailure != nil {
		t.Errorf("the result of the replaced connection changed the new one: %+v, %v", source, err)
	}
}

func TestUnlinkDeletesUnchangedLockedChallenge(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t,
		ctfdtest.Challenge{ID: 1, Name: "First", Locked: true}, ctfdtest.Challenge{ID: 2, Name: "Second", Locked: true},
		ctfdtest.Challenge{ID: 3, Name: "Open"}, ctfdtest.Challenge{ID: 4, Name: "Locked again", Description: "Read before."})
	s.sync(t)
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil || len(board.Challenges) != 4 {
		t.Fatalf("the board has %d challenges, %v", len(board.Challenges), err)
	}
	var planned string
	for _, challenge := range board.Challenges {
		if challenge.Locked {
			planned = challenge.ID
		}
	}
	s.comment(t, planned)
	// CTFd lists a locked challenge as "???", also one that it showed before.
	s.ctfd.SetChallenges(
		ctfdtest.Challenge{ID: 1, Name: "First", Locked: true}, ctfdtest.Challenge{ID: 2, Name: "Second", Locked: true},
		ctfdtest.Challenge{ID: 3, Name: "Open"}, ctfdtest.Challenge{ID: 4, Name: "Locked again", Locked: true})
	s.sync(t)

	respelled := tokenInput(s.ctfd)
	respelled.URL = strings.Replace(respelled.URL, "http://", "HTTP://", 1) + "/"
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, respelled); err != nil {
		t.Fatal(err)
	}
	if open := s.challenge(t, "Open"); open.ManagedBy != model.ManagedByPlatform {
		t.Error("another spelling of the address unlinked the challenges")
	}
	s.Service.ctfd = &ctfd.Client{HTTP: &http.Client{Transport: overPlainHTTP{}}}
	respelled.URL = strings.Replace(s.ctfd.URL, "http://", "https://", 1)
	if source, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, respelled); err != nil || source.URL != respelled.URL {
		t.Fatalf("the connection over https is %+v, %v", source, err)
	}
	if open := s.challenge(t, "Open"); open.ManagedBy != model.ManagedByPlatform {
		t.Error("https in place of http unlinked the challenges")
	}
	if sameCTFd("https://ctf.example", "https://ctf.example/play") {
		t.Error("another path counts as the same CTFd")
	}

	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	board, err = s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil || len(board.Challenges) != 3 {
		t.Fatalf("the unlink left %d challenges, want all but the locked one that nobody has changed, %v", len(board.Challenges), err)
	}
	for _, challenge := range board.Challenges {
		if challenge.ManagedBy != model.ManagedByTeam || challenge.Locked || challenge.SolvedOnCTFd {
			t.Errorf("the unlinked challenge is %+v", challenge)
		}
	}
}

func TestUnlinkKeepsLockedChallengeWithTeamWork(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t,
		ctfdtest.Challenge{ID: 1, Locked: true}, ctfdtest.Challenge{ID: 2, Locked: true},
		ctfdtest.Challenge{ID: 3, Locked: true}, ctfdtest.Challenge{ID: 4, Locked: true},
		ctfdtest.Challenge{ID: 5, Locked: true})
	s.sync(t)
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil || len(board.Challenges) != 5 {
		t.Fatalf("the board has %d challenges, %v", len(board.Challenges), err)
	}
	claimed, withFinding := board.Challenges[0].ID, board.Challenges[1].ID
	withComment, withFlag := board.Challenges[2].ID, board.Challenges[3].ID
	claimWork(t, s.Service, s.captain, claimed, "Read the source")
	_, token := addClient(t, s.Service, s.captain, model.APIToken{TeamID: s.competition.TeamID, Name: "laptop"})
	client := authenticateAPIToken(t, s.Service, token)
	if _, err := s.AddFinding(t.Context(), s.captain, withFinding, model.Finding{Title: "Needs the first flag"}); err != nil {
		t.Fatal(err)
	}
	if _, err := s.AddComment(t.Context(), client, withComment, nil, "Opens tomorrow"); err != nil {
		t.Fatal(err)
	}
	saveFlag(t, s.Service, client, withFlag, "EOF{early}")

	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	for _, kept := range []string{claimed, withFinding, withComment, withFlag} {
		if _, _, err := s.Challenge(t.Context(), s.captain, kept); err != nil {
			t.Errorf("a locked challenge that the team worked on got %v", err)
		}
	}
	if _, _, err := s.Challenge(t.Context(), s.captain, board.Challenges[4].ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("the locked challenge that nobody has changed got %v", err)
	}
}

// overPlainHTTP lets an https address reach the made-up CTFd, which has no certificate.
type overPlainHTTP struct{}

func (overPlainHTTP) RoundTrip(r *http.Request) (*http.Response, error) {
	plain := r.Clone(r.Context())
	plain.URL.Scheme = "http"
	return http.DefaultTransport.RoundTrip(plain)
}

func TestExpiredSessionFailsSync(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	session := tokenInput(s.ctfd)
	session.CredentialKind, session.Credential = model.CTFdSession, ctfdtest.Session
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, session); err != nil {
		t.Fatal(err)
	}
	s.sync(t)
	// CTFd with public challenges shows them to a session that has ended, with nothing solved.
	s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path == "/api/v1/users/me" {
			w.WriteHeader(http.StatusForbidden)
		}
		return r.URL.Path == "/api/v1/users/me"
	})
	if synced := s.sync(t); synced.Result != nil || synced.LastFailure == nil || synced.LastFailure.Reason != "credential_rejected" {
		t.Errorf("a sync with an ended session gave %+v and %+v", synced.Result, synced.LastFailure)
	}
	if warmUp := s.challenge(t, "Warm-up"); !warmUp.SolvedOnCTFd {
		t.Error("a sync with an ended session took the solve away")
	}
}

func TestCredentialIsBoundToURL(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "reecho.db")
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	competition := addCompetition(t, s, captain, addTeam(t, s, captain))
	first, other := newCTFd(t), newCTFd(t)
	if _, err := s.SetCTFdSource(t.Context(), captain, competition.ID, tokenInput(first)); err != nil {
		t.Fatal(err)
	}
	requests := first.Requests()
	// Someone who can write the database, but has no key, points the row elsewhere.
	queryStrings(t, path, "UPDATE platform_connections SET url = '"+other.URL+"' RETURNING url")
	synced, err := s.SyncCTFd(t.Context(), captain, competition.ID)
	if err != nil || synced.LastFailure == nil || synced.LastFailure.Reason != model.CTFdKeyUnavailable {
		t.Errorf("a sync of a row with another address gave %+v, %v", synced.LastFailure, err)
	}
	if first.Requests() != requests || other.Requests() != 0 {
		t.Error("the credential left the server for an address that it was not sealed for")
	}
}

func TestStopCancelsRequestedSync(t *testing.T) {
	s := newSyncedTeam(t, baseChallenges()...)
	started, _ := block(t, s.ctfd)
	done := make(chan error, 1)
	go func() {
		_, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID)
		done <- err
	}()
	<-started
	s.Stop()
	select {
	case err := <-done:
		if !errors.Is(err, ErrStopping) {
			t.Errorf("a sync in a server that stops got %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Error("a sync held its request after the server began to stop")
	}
	before := s.lastSeq(t)
	if _, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID); !errors.Is(err, ErrStopping) {
		t.Errorf("a sync after the stop got %v", err)
	}
	if after := s.lastSeq(t); after != before {
		t.Errorf("a sync after the stop wrote %d events", after-before)
	}
}

func TestSolveOnCTFdEndsClaims(t *testing.T) {
	t.Parallel()
	onCTFd := baseChallenges()
	s := newSyncedTeam(t, onCTFd...)
	s.sync(t)
	claimed := claimWork(t, s.Service, s.captain, s.challenge(t, "RSA").ID, "Factor it")
	onCTFd[2].Solved = true
	s.ctfd.SetChallenges(onCTFd...)
	s.sync(t)

	history, err := s.ClaimHistory(t.Context(), s.captain, s.competition.ID, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	if len(history.Claims) != 1 || history.Claims[0].ID != claimed.ID || history.Claims[0].EndReason == nil ||
		*history.Claims[0].EndReason != "solved" {
		t.Errorf("after CTFd reported the solve the claims are %+v", history.Claims)
	}
}

func TestFlagsAndSyncKeepTheirChanges(t *testing.T) {
	t.Parallel()
	onCTFd := baseChallenges()
	s := newSyncedTeam(t, onCTFd...)
	s.sync(t)
	rsa := s.challenge(t, "RSA").ID
	report := func(solved bool) {
		t.Helper()
		onCTFd[2].Solved = solved
		s.ctfd.SetChallenges(onCTFd...)
		s.sync(t)
	}
	flag := saveFlag(t, s.Service, s.captain, rsa, "EOF{primes}")
	judge := func(from, to model.FlagStatus) {
		t.Helper()
		if _, err := s.JudgeFlag(t.Context(), s.captain, flag.ID, from, to, ""); err != nil {
			t.Fatal(err)
		}
	}
	expect := func(step string, state model.ChallengeState, status model.FlagStatus) {
		t.Helper()
		challenge, _, err := s.Challenge(t.Context(), s.captain, rsa)
		if err != nil {
			t.Fatal(err)
		}
		if challenge.State != state || len(challenge.Flags) != 1 || challenge.Flags[0].Status != status {
			t.Errorf("after %s the challenge is %s with the flags %+v, want %s and %s", step, challenge.State, challenge.Flags, state, status)
		}
	}

	report(true)
	expect("a solve on CTFd", model.StateSolved, model.FlagUnsubmitted)
	judge(model.FlagUnsubmitted, model.FlagAccepted)
	judge(model.FlagAccepted, model.FlagUnsubmitted)
	expect("a withdrawn judgment", model.StateSolved, model.FlagUnsubmitted)
	judge(model.FlagUnsubmitted, model.FlagRejected)
	expect("a rejected flag", model.StateSolved, model.FlagRejected)
	judge(model.FlagRejected, model.FlagUnsubmitted)
	judge(model.FlagUnsubmitted, model.FlagAccepted)
	report(false)
	expect("the removal of the solve", model.StateSolved, model.FlagAccepted)
	judge(model.FlagAccepted, model.FlagUnsubmitted)
	expect("a withdrawn judgment without a solve on CTFd", model.StateReview, model.FlagUnsubmitted)

	s.ctfd.SetChallenges(onCTFd[0])
	s.sync(t)
	expect("the removal from CTFd", model.StateReview, model.FlagUnsubmitted)
}

func TestLostHintContentIsRevision(t *testing.T) {
	t.Parallel()
	stored := []model.Hint{{ID: "7", Title: "Offset", Content: new("It is 72.")}}
	if !hintsRevised(stored, []model.Hint{{ID: "7", Title: "Offset"}}) {
		t.Error("a hint that lost its content counts as unchanged")
	}
}

func TestSyncWithoutServerKeyFails(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "reecho.db")
	server := newCTFd(t, baseChallenges()...)
	s := openService(t, path)
	captain := addUser(t, s, "captain")
	competition := addCompetition(t, s, captain, addTeam(t, s, captain))
	if _, err := s.SetCTFdSource(t.Context(), captain, competition.ID, tokenInput(server)); err != nil {
		t.Fatal(err)
	}
	keyPath := filepath.Join(filepath.Dir(path), "server.key")
	if err := os.Remove(keyPath); err != nil {
		t.Fatal(err)
	}
	requests := server.Requests()
	expectFailure := func(when string) {
		t.Helper()
		synced, err := openService(t, path).SyncCTFd(t.Context(), captain, competition.ID)
		if err != nil || synced.LastFailure == nil || synced.LastFailure.Reason != model.CTFdKeyUnavailable {
			t.Errorf("a sync with %s gave %+v, %v", when, synced.LastFailure, err)
		}
	}

	expectFailure("a lost key")
	otherDirectory := t.TempDir()
	openService(t, filepath.Join(otherDirectory, "reecho.db"))
	if err := os.Rename(filepath.Join(otherDirectory, "server.key"), keyPath); err != nil {
		t.Fatal(err)
	}
	expectFailure("the key of another server")
	if server.Requests() != requests {
		t.Error("a sync without the key of the credential reached CTFd")
	}
}

func TestSyncTruncatesText(t *testing.T) {
	t.Parallel()
	long := strings.Repeat("長", maxMarkdownBytes)
	s := newSyncedTeam(t,
		ctfdtest.Challenge{
			ID: 1, Name: "Two\nlines\x00" + long, Category: long, Value: -5, Description: long,
			Connection: "nc pwn.example 1337\r\nnc other.example 1", Files: []string{"/files/a/" + long},
			Hints: []ctfdtest.Hint{{ID: 1, Title: long, Content: long, Unlocked: true}},
		},
		ctfdtest.Challenge{ID: 1, Name: "Same ID"},
		ctfdtest.Challenge{ID: 2, Name: " \u200b "},
	)
	if synced := s.sync(t); synced.Result == nil || synced.Result.Added != 2 {
		t.Fatalf("the sync gave %+v and %+v", synced.Result, synced.LastFailure)
	}
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, summary := range board.Challenges {
		challenge := model.Challenge{ChallengeSummary: summary.ChallengeSummary}
		if err := validateChallenge(&challenge); err != nil || strings.ContainsAny(summary.Name+summary.Connection, "\r\n\x00") {
			t.Errorf("the challenge %.20q breaks the limits of a challenge, %v", summary.Name, err)
		}
	}
	if fitted := s.challenge(t, "#2"); fitted.Points == nil || *fitted.Points != 0 {
		t.Errorf("the challenge without a visible name is %+v", fitted)
	}
}

func TestConcurrentSyncIsRefused(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	started, release := block(t, s.ctfd)
	done := make(chan error, 1)
	go func() {
		_, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID)
		done <- err
	}()
	<-started
	if _, err := s.SyncCTFd(t.Context(), s.captain, s.competition.ID); !errors.Is(err, ErrCTFdSyncRunning) {
		t.Errorf("a second sync during the first got %v", err)
	}
	release()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if board, err := s.Board(t.Context(), s.captain, s.competition.ID); err != nil || len(board.Challenges) != 4 {
		t.Errorf("the board has %d challenges, %v", len(board.Challenges), err)
	}
}

func TestRepeatedUnlinkKeepsCTFdIDUnique(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA"})
	for range 2 {
		s.sync(t)
		renamed := s.challenge(t, "RSA")
		edit := model.ChallengeEdit{Version: renamed.Version, Name: new("Ours")}
		if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
			t.Fatalf("the unlink of a CTFd ID that an earlier unlink left got %v", err)
		}
		if _, err := s.EditChallenge(t.Context(), s.captain, renamed.ID, edit); err != nil {
			t.Fatal(err)
		}
		if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(s.ctfd)); err != nil {
			t.Fatal(err)
		}
	}
}

func TestManagedChallengeIsNotDeletable(t *testing.T) {
	t.Parallel()
	solved := baseChallenges()
	s := newSyncedTeam(t, solved...)
	s.sync(t)
	warmUp, rsa := s.challenge(t, "Warm-up"), s.challenge(t, "RSA")
	if err := s.DeleteChallenge(t.Context(), s.captain, rsa.ID); !errors.Is(err, ErrDeleteManagedByCTFd) {
		t.Errorf("the deletion of a challenge that CTFd manages got %v", err)
	}
	for _, closing := range []model.Challenge{warmUp, rsa} {
		if _, err := s.MoveChallenge(t.Context(), s.captain, closing.ID, closing.State, model.StateClosed, "not worth it"); err != nil {
			t.Fatal(err)
		}
	}

	solved[0].Value = 400
	s.ctfd.SetChallenges(solved...)
	s.sync(t)
	if warmUp = s.challenge(t, "Warm-up"); warmUp.State != model.StateClosed || warmUp.StateNote != "not worth it" {
		t.Errorf("a sync moved a closed challenge that CTFd already showed as solved to %s", warmUp.State)
	}
	if rsa = s.challenge(t, "RSA"); rsa.State != model.StateClosed {
		t.Errorf("a sync moved a closed challenge to %s", rsa.State)
	}
	solved[2].Solved = true
	s.ctfd.SetChallenges(solved...)
	s.sync(t)
	if rsa = s.challenge(t, "RSA"); rsa.State != model.StateSolved {
		t.Errorf("a closed challenge that the account then solved on CTFd is %s", rsa.State)
	}

	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteChallenge(t.Context(), s.captain, rsa.ID); err != nil {
		t.Errorf("the deletion after the connection is gone got %v", err)
	}
}

// reconnect removes the connection, sets one to the given CTFd and syncs.
func (s syncedTeam) reconnect(t *testing.T, to *ctfdtest.Server) model.PlatformSync {
	t.Helper()
	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(to)); err != nil {
		t.Fatal(err)
	}
	return s.sync(t)
}

func TestReconnectMatchesPreviousCTFdID(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t,
		ctfdtest.Challenge{ID: 1, Name: "RSA"}, ctfdtest.Challenge{ID: 2, Name: "Login"}, ctfdtest.Challenge{ID: 3, Name: "Renamed"})
	s.add(t, "rsa")
	s.add(t, "LOGIN")
	if first := s.sync(t); !resultIs(first, model.PlatformSyncResult{Added: 1, Linked: 2}) {
		t.Fatalf("the first sync gave %+v", first.Result)
	}
	s.add(t, "rsa")
	for range 2 {
		if again := s.reconnect(t, s.ctfd); !resultIs(again, model.PlatformSyncResult{Linked: 3}) {
			t.Fatalf("the sync after a reconnect gave %+v, so a name that two challenges of the team have was imported again", again.Result)
		}
	}

	// Another event at the same address has other challenges under the same IDs.
	s.ctfd.SetChallenges(
		ctfdtest.Challenge{ID: 1, Name: "Login"}, ctfdtest.Challenge{ID: 2, Name: "Renamed"}, ctfdtest.Challenge{ID: 3, Name: "Sequel"})
	next := s.reconnect(t, s.ctfd)
	if !resultIs(next, model.PlatformSyncResult{Added: 1, Linked: 2}) {
		t.Errorf("the sync with other challenges under the same IDs gave %+v", next.Result)
	}
	if login := s.challenge(t, "Login"); login.CTFdID == nil || *login.CTFdID != "1" {
		t.Errorf("the challenge with the name of ID 1 has ID %v", login.CTFdID)
	}
	if again := s.reconnect(t, s.ctfd); !resultIs(again, model.PlatformSyncResult{Linked: 3}) {
		t.Errorf("the reconnect after that gave %+v", again.Result)
	}

	// At another address the ID says nothing, and the name has two candidates.
	s.add(t, "login")
	elsewhere := s.reconnect(t, newCTFd(t, ctfdtest.Challenge{ID: 1, Name: "Login"}))
	if !resultIs(elsewhere, model.PlatformSyncResult{Added: 1}) {
		t.Errorf("the sync with another CTFd gave %+v", elsewhere.Result)
	}
}

func TestRelockedChallengeReturnsOnlyByID(t *testing.T) {
	t.Parallel()
	heap := ctfdtest.Challenge{ID: 4, Name: "Heap", Description: "Read before."}
	relocked := heap
	relocked.Locked = true
	otherLocked := ctfdtest.Challenge{ID: 9, Name: "Stack", Locked: true}

	s := newSyncedTeam(t, heap)
	s.sync(t)
	id := s.challenge(t, "Heap").ID
	s.comment(t, id)
	s.ctfd.SetChallenges(relocked)
	s.sync(t)

	elsewhere := s.reconnect(t, newCTFd(t, otherLocked))
	if !resultIs(elsewhere, model.PlatformSyncResult{Added: 1}) {
		t.Errorf("the sync with another CTFd that has a locked challenge gave %+v", elsewhere.Result)
	}
	if got, _, err := s.Challenge(t.Context(), s.captain, id); err != nil || got.ManagedBy != model.ManagedByTeam || got.Description != "Read before." {
		t.Errorf("another CTFd took over the relocked challenge: %+v, %v", got, err)
	}
}

func TestRelockedChallengeReturnsUnderItsName(t *testing.T) {
	t.Parallel()
	heap := ctfdtest.Challenge{ID: 4, Name: "Heap", Description: "Read before."}
	relocked := heap
	relocked.Locked = true

	s := newSyncedTeam(t, heap)
	s.sync(t)
	id := s.challenge(t, "Heap").ID
	s.comment(t, id)
	s.ctfd.SetChallenges(relocked)
	s.sync(t)

	s.ctfd.SetChallenges(heap, ctfdtest.Challenge{ID: 9, Name: "Stack", Locked: true})
	if again := s.reconnect(t, s.ctfd); !resultIs(again, model.PlatformSyncResult{Added: 1, Linked: 1}) {
		t.Errorf("the sync after the reconnect gave %+v", again.Result)
	}
	if got := s.challenge(t, "Heap"); got.ID != id || got.CTFdID == nil || *got.CTFdID != "4" {
		t.Errorf("the relocked challenge returned as %+v", got)
	}

	// Locked again while the connection is away, it is ??? on CTFd and Heap here.
	s.ctfd.SetChallenges(relocked)
	s.reconnect(t, s.ctfd)
	if got, _, err := s.Challenge(t.Context(), s.captain, id); err != nil || got.ManagedBy != model.ManagedByPlatform {
		t.Errorf("the challenge that CTFd locked meanwhile is %+v, %v", got, err)
	}
}

func TestChallengeUnlockedWhileDisconnectedReturns(t *testing.T) {
	t.Parallel()
	hidden := ctfdtest.Challenge{ID: 1, Name: "Sequel", Locked: true}
	s := newSyncedTeam(t, hidden)
	s.sync(t)
	id := s.challenge(t, "???").ID
	s.comment(t, id)
	hidden.Locked = false
	s.ctfd.SetChallenges(hidden)
	if again := s.reconnect(t, s.ctfd); !resultIs(again, model.PlatformSyncResult{Linked: 1}) {
		t.Errorf("the sync after the reconnect gave %+v", again.Result)
	}
	if got := s.challenge(t, "Sequel"); got.ID != id {
		t.Errorf("the unlocked challenge is %+v", got)
	}
}

func TestLinkKeepsHintContent(t *testing.T) {
	t.Parallel()
	hinted := func(unlocked bool) ctfdtest.Challenge {
		hint := ctfdtest.Hint{ID: 7, Title: "Offset", Content: "It is 72.", Unlocked: unlocked}
		return ctfdtest.Challenge{ID: 1, Name: "RSA", Solved: true, Hints: []ctfdtest.Hint{hint}}
	}
	s := newSyncedTeam(t, hinted(true))
	s.sync(t)
	ours := s.challenge(t, "RSA")
	if _, err := s.MoveChallenge(t.Context(), s.captain, ours.ID, model.StateSolved, model.StateOpen, ""); err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	// Under another name the challenge does not return by itself.
	renamed := model.ChallengeEdit{Version: ours.Version, Name: new("RSA of last year")}
	if _, err := s.EditChallenge(t.Context(), s.captain, ours.ID, renamed); err != nil {
		t.Fatal(err)
	}
	// Another account of the same CTFd has not unlocked the hint.
	s.ctfd.SetChallenges(hinted(false))
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(s.ctfd)); err != nil {
		t.Fatal(err)
	}
	if synced := s.sync(t); !resultIs(synced, model.PlatformSyncResult{Added: 1}) {
		t.Fatalf("the sync gave %+v", synced.Result)
	}
	linked, err := s.LinkChallengeToCTFd(t.Context(), s.captain, ours.ID, "1")
	if err != nil {
		t.Fatal(err)
	}
	if len(linked.Hints) != 1 || linked.Hints[0].Content == nil || *linked.Hints[0].Content != "It is 72." {
		t.Errorf("the link lost the content of the hint: %+v", linked.Hints)
	}
	if linked.State != model.StateOpen || !linked.SolvedOnCTFd {
		t.Errorf("the link moved a challenge that a person had moved out of solved to %s", linked.State)
	}
}

func TestLinkLeavesHintContentOfOtherCTFd(t *testing.T) {
	t.Parallel()
	hinted := func(content string, unlocked bool) ctfdtest.Challenge {
		hint := ctfdtest.Hint{ID: 7, Title: "Offset", Content: content, Unlocked: unlocked}
		return ctfdtest.Challenge{ID: 1, Name: "RSA", Hints: []ctfdtest.Hint{hint}}
	}
	s := newSyncedTeam(t, hinted("It is 72.", true))
	s.sync(t)
	ours := s.challenge(t, "RSA")
	s.reconnect(t, newCTFd(t, ctfdtest.Challenge{ID: 5, Name: "Elsewhere"}))
	renamed := model.ChallengeEdit{Version: ours.Version, Name: new("RSA of last year")}
	if _, err := s.EditChallenge(t.Context(), s.captain, ours.ID, renamed); err != nil {
		t.Fatal(err)
	}
	s.reconnect(t, newCTFd(t, hinted("Look at the exponent.", false)))
	linked, err := s.LinkChallengeToCTFd(t.Context(), s.captain, ours.ID, "1")
	if err != nil {
		t.Fatal(err)
	}
	if len(linked.Hints) != 1 || linked.Hints[0].Content != nil {
		t.Errorf("the locked hint of the CTFd shows the content of another one: %+v", linked.Hints)
	}
}

func TestLinkRestartsClaim(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, ctfdtest.Challenge{ID: 1, Name: "RSA"})
	s.sync(t)
	ours := s.add(t, "RSA of last year")
	claimed := claimWork(t, s.Service, s.captain, ours.ID, "Factor it")
	later := claimed.StartedAt.Add(10 * time.Minute)
	s.store.Now = func() time.Time { return later }
	linked, err := s.LinkChallengeToCTFd(t.Context(), s.captain, ours.ID, "1")
	if err != nil {
		t.Fatal(err)
	}
	if want := claimed.ExpiresAt.Add(10 * time.Minute); len(linked.Claims) != 1 || !linked.Claims[0].ExpiresAt.Equal(want) {
		t.Errorf("after the link the claims are %+v, want one until %s", linked.Claims, want)
	}
}
