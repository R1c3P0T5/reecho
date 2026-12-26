package service

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd"
	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var announcedAt = time.Date(2026, 5, 1, 12, 0, 0, 250_000_000, time.UTC)

func onCTFd(id int64, title, content string) ctfdtest.Announcement {
	return ctfdtest.Announcement{ID: id, Title: title, Content: content, At: announcedAt.Add(time.Duration(id) * time.Minute)}
}

// announced lists the announcements, newest first, as "title: names of the challenges", with a mark for a withdrawn one.
func (s syncedTeam) announced(t *testing.T) (shown []string) {
	t.Helper()
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, a := range s.announcements(t) {
		names := []string{}
		for _, challenge := range board.Challenges {
			if slices.Contains(a.ChallengeIDs, challenge.ID) {
				names = append(names, challenge.Name)
			}
		}
		slices.Sort(names)
		line := a.Title + ": " + strings.Join(names, ", ")
		if a.WithdrawnAt != nil {
			line += " (withdrawn)"
		}
		shown = append(shown, line)
	}
	return shown
}

func (s syncedTeam) announcements(t *testing.T) []model.Announcement {
	t.Helper()
	announcements, _, err := s.Announcements(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	return announcements
}

func (s syncedTeam) expectAnnounced(t *testing.T, when string, want ...string) {
	t.Helper()
	if got := s.announced(t); !slices.Equal(got, want) {
		t.Errorf("%s: the announcements are %q, want %q", when, got, want)
	}
}

func TestSyncNotifiesOnceOfAnnouncements(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	onSite := []ctfdtest.Announcement{onCTFd(1, "Welcome", "Have fun."), onCTFd(2, "Rules", "Be kind.")}
	expect := func(when string, want ...model.EventType) {
		t.Helper()
		s.ctfd.SetAnnouncements(onSite...)
		s.sync(t)
		if got := unreadTypes(t, s.Service, s.captain); !slices.Equal(got, want) {
			t.Errorf("%s: told of %q, want %q", when, got, want)
		}
	}
	since := s.lastSeq(t)
	expect("first sync", model.EventChallengesImported)
	expect("sync without a change")

	onSite = append(onSite, onCTFd(3, "RSA and Baby pwn", "secret-body"))
	expect("one that names two challenges", model.EventAnnouncementAdded)
	onSite = append(onSite, onCTFd(4, "Hint", "Look closer."), onCTFd(5, "RSA", "It is back."))
	expect("two", model.EventAnnouncementsImported)
	if imported := notificationsOf(t, s.Service, s.captain).Notifications[0]; imported.Event.Data["count"] != float64(2) {
		t.Errorf("the event for two has %v", imported.Event.Data)
	}
	onSite[2].Content = "secret-body, corrected"
	expect("another text")
	onSite = onSite[1:]
	expect("one less")

	// Another token of the same CTFd is no first sync.
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(s.ctfd)); err != nil {
		t.Fatal(err)
	}
	onSite = append(onSite, onCTFd(6, "End", "One hour left."))
	expect("one after a new credential", model.EventAnnouncementAdded)

	// The team activity shows these in place of one line for each announcement.
	var counts []any
	for _, event := range eventsAfter(t, s.Service, s.captain, s.teamID, since) {
		if event.Type == model.EventAnnouncementsImported {
			counts = append(counts, event.Data["count"])
		}
	}
	if want := []any{float64(2), float64(1), float64(2), float64(1)}; !slices.Equal(counts, want) {
		t.Errorf("the events count %v, want %v", counts, want)
	}

	events, err := json.Marshal(eventsAfter(t, s.Service, s.captain, s.teamID, since))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(events), "secret-body") {
		t.Error("the events hold the text of a titled announcement")
	}
}

// CTFd on SQLite gives the ID of a deleted announcement to the next.
func TestReusedAnnouncementIDIsAnother(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	old := onCTFd(1, "RSA is down", "Wait.")
	s.ctfd.SetAnnouncements(old)
	s.sync(t)
	next := old
	next.Title, next.At = "Web is down", old.At.Add(time.Hour)
	s.ctfd.SetAnnouncements(next)
	synced := s.sync(t)
	s.expectAnnounced(t, "after the reuse", "Web is down: ", "RSA is down: RSA (withdrawn)")
	if want := (model.SyncedAnnouncements{Added: 1, Withdrawn: 1}); synced.Result.Announcements != want {
		t.Errorf("the sync counts %+v", synced.Result.Announcements)
	}
	if at := s.announcements(t)[0].PublishedAt; !at.Equal(next.At.Truncate(time.Second)) {
		t.Errorf("published at %s, want %s", at, next.At)
	}

	s.ctfd.SetAnnouncements(old, next)
	since := s.lastSeq(t)
	s.sync(t)
	s.expectAnnounced(t, "after the first is back", "Web is down: ", "RSA is down: RSA")
	if changes := changesOf(eventsAfter(t, s.Service, s.captain, s.teamID, since)); !slices.ContainsFunc(changes, func(c string) bool {
		return strings.HasPrefix(c, s.challenge(t, "RSA").ID+" announcement_edited restored")
	}) {
		t.Errorf("the return left the events %q", changes)
	}
}

func TestUnreadableAnnouncementsStay(t *testing.T) {
	t.Parallel()
	for name, c := range map[string]struct {
		status int
		body   string
		want   model.AnnouncementsFailureReason
	}{
		"empty":           {200, `{"success": true, "data": []}`, ""},
		"refused":         {403, ctfdtest.Refusal, "forbidden"},
		"not found":       {404, ctfdtest.Refusal, model.AnnouncementsNotOffered},
		"server error":    {500, ctfdtest.Refusal, "server_error"},
		"page":            {200, ctfdtest.Refusal, "unexpected_response"},
		"truncated":       {200, `{"success": true, "data": [{"id": 2, "title": "Ru`, "unexpected_response"},
		"without data":    {200, `{"success": true, "data": null}`, "unexpected_response"},
		"without success": {200, `{"success": false, "data": [{"id": 2}]}`, "unexpected_response"},
		"without IDs":     {200, `{"success": true, "data": [{"title": "Rules"}]}`, "unexpected_response"},
		"first of pages":  {200, `{"success": true, "data": [{"id": 9}], "meta": {"pagination": {"next": 2}}}`, "unexpected_response"},
		"too large":       {200, `{"success": true, "data": [{"id": 2, "title": "` + strings.Repeat("a", maxCTFdResponseBytes) + `"}]}`, "too_large"},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			s := newSyncedTeam(t, baseChallenges()...)
			s.ctfd.SetAnnouncements(onCTFd(1, "Welcome", "Have fun."), onCTFd(2, "Rules", "Be kind."))
			s.sync(t)
			s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
				if r.URL.Path != "/api/v1/notifications" {
					return false
				}
				w.WriteHeader(c.status)
				_, _ = w.Write([]byte(c.body))
				return true
			})
			s.ctfd.SetChallenges(append(baseChallenges(), ctfdtest.Challenge{ID: 5, Name: "Late"})...)
			synced := s.sync(t)
			if synced.Result == nil || synced.Result.Added != 1 || synced.LastFailure != nil {
				t.Errorf("the challenges gave %+v and %+v", synced.Result, synced.LastFailure)
			}
			if got := synced.AnnouncementsFailure; (got == nil) != (c.want == "") || got != nil && *got != c.want {
				t.Errorf("the reason is %v, want %q", got, c.want)
			}
			s.expectAnnounced(t, "after the failure", "Rules: ", "Welcome: ")

			s.ctfd.Override(nil)
			if synced := s.sync(t); synced.AnnouncementsFailure != nil {
				t.Errorf("after a success the reason is still %s", *synced.AnnouncementsFailure)
			}
		})
	}
}

// CTFd lists what it told one team or user to everyone.
func TestAnnouncementsForOthersAreLeftOut(t *testing.T) {
	t.Parallel()
	for mode, want := range map[string][]string{
		"teams": {"Our account: ", "Our team: ", "All: "},
		"users": {"Our account: ", "All: "},
	} {
		s := newSyncedTeam(t, baseChallenges()...)
		if mode == "users" {
			s.ctfd.UseUserMode()
		}
		// The made-up account is user 7 in team 3.
		forOne := func(id int64, title string, userID, teamID int64) ctfdtest.Announcement {
			a := onCTFd(id, title, "Text")
			a.UserID, a.TeamID = userID, teamID
			return a
		}
		s.ctfd.SetAnnouncements(onCTFd(1, "All", "Text"), forOne(2, "Our team", 0, 3), forOne(3, "Other team", 0, 7),
			forOne(4, "Our account", 7, 0), forOne(5, "Other account", 3, 0))
		s.sync(t)
		s.expectAnnounced(t, mode, want...)
	}
}

func TestCorrectedLinksSurviveSync(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	onSite := []ctfdtest.Announcement{onCTFd(1, "Down", "RSA and Sequel 2 restart."), onCTFd(2, "Corrected", "RSA restarts.")}
	s.ctfd.SetAnnouncements(onSite...)
	s.sync(t)
	s.expectAnnounced(t, "at first", "Corrected: RSA", "Down: RSA")

	corrected := s.announcements(t)[0]
	links := model.AnnouncementEdit{Version: corrected.Version, ChallengeIDs: &[]string{s.challenge(t, "Baby pwn").ID}}
	if _, err := s.EditAnnouncement(t.Context(), s.captain, corrected.ID, links); err != nil {
		t.Fatal(err)
	}
	s.ctfd.SetChallenges(append(baseChallenges(), ctfdtest.Challenge{ID: 5, Name: "Sequel 2"})...)
	s.sync(t)
	s.expectAnnounced(t, "with a later challenge", "Corrected: Baby pwn", "Down: RSA, Sequel 2")

	onSite[0].Content, onSite[1].Content = "Only Baby pwn restarts.", "RSA is back."
	s.ctfd.SetAnnouncements(onSite...)
	s.sync(t)
	s.expectAnnounced(t, "with other texts", "Corrected: Baby pwn", "Down: Baby pwn")
	if text := s.announcements(t)[0].Text; text != "RSA is back." {
		t.Errorf("the text of the corrected one is %q", text)
	}
}

func TestOnlySyncEditsManagedAnnouncement(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.ctfd.SetAnnouncements(onCTFd(1, "Kept", "Text"), onCTFd(2, "Reworded", "Text"), onCTFd(3, "", "<p>Untitled</p>"), onCTFd(4, "Only a title", ""))
	s.sync(t)
	managed := s.announcements(t)
	for _, a := range managed {
		edit := model.AnnouncementEdit{Version: a.Version, Title: new("Ours")}
		if _, err := s.EditAnnouncement(t.Context(), s.captain, a.ID, edit); !errors.Is(err, ErrAnnouncementManagedByCTFd) {
			t.Errorf("rewording %q got %v", a.Title, err)
		}
		if err := s.DeleteAnnouncement(t.Context(), s.captain, a.ID); !errors.Is(err, ErrAnnouncementManagedByCTFd) {
			t.Errorf("deleting %q got %v", a.Title, err)
		}
	}
	links := model.AnnouncementEdit{Version: 1, ChallengeIDs: &[]string{s.challenge(t, "RSA").ID}}
	if _, err := s.EditAnnouncement(t.Context(), s.captain, managed[0].ID, links); err != nil {
		t.Errorf("linking one without a text got %v", err)
	}

	if err := s.DeleteCTFdSource(t.Context(), s.captain, s.competition.ID); err != nil {
		t.Fatal(err)
	}
	edit := model.AnnouncementEdit{Version: 1, Title: new("Ours")}
	if _, err := s.EditAnnouncement(t.Context(), s.captain, managed[2].ID, edit); err != nil {
		t.Errorf("rewording after the connection is gone got %v", err)
	}
	if err := s.DeleteAnnouncement(t.Context(), s.captain, managed[1].ID); err != nil {
		t.Errorf("deleting after the connection is gone got %v", err)
	}
	unreadTypes(t, s.Service, s.captain)

	// The words of the member stay, and the unchanged one is not there twice.
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(s.ctfd)); err != nil {
		t.Fatal(err)
	}
	s.sync(t)
	s.expectAnnounced(t, "after the connection is back", "Only a title: RSA", ": ", "Reworded: ", "Ours: ", "Kept: ")
	if told := unreadTypes(t, s.Service, s.captain); slices.Contains(told, model.EventAnnouncementAdded) || slices.Contains(told, model.EventAnnouncementsImported) {
		t.Errorf("the new connection told of %q", told)
	}

	elsewhere := newCTFd(t, baseChallenges()...)
	elsewhere.SetAnnouncements(onCTFd(1, "Elsewhere", "Text"))
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(elsewhere)); err != nil {
		t.Fatal(err)
	}
	s.sync(t)
	for _, a := range s.announcements(t) {
		if isManaged := a.ManagedBy == model.ManagedByPlatform; isManaged != (a.Title == "Elsewhere") || a.WithdrawnAt != nil {
			t.Errorf("after a change to another CTFd there is %+v", a)
		}
	}
}

func TestLimitsOfSyncedAnnouncements(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	long := ctfdtest.Announcement{ID: 1, Title: strings.Repeat("題", 300), Content: strings.Repeat("題", maxAnnouncementBytes), At: announcedAt}
	onSite := []ctfdtest.Announcement{long}
	s.ctfd.SetAnnouncements(onSite...)
	s.sync(t)
	if a := s.announcements(t)[0]; !a.Truncated || len(a.Text) > maxAnnouncementBytes || !strings.HasSuffix(a.Text, "題") ||
		len([]rune(a.Title)) != maxAnnouncementTitleCharacters {
		t.Errorf("the long one has %d characters, %d bytes and truncated %t", len([]rune(a.Title)), len(a.Text), a.Truncated)
	}

	for id := range int64(maxAnnouncementsOfSync + 1) {
		onSite = append(onSite, onCTFd(id+2, fmt.Sprint("Number ", id), "Text"))
	}
	s.ctfd.SetAnnouncements(onSite...)
	if synced := s.sync(t); synced.Result.Announcements != (model.SyncedAnnouncements{Added: maxAnnouncementsOfSync}) {
		t.Errorf("the sync of more than it takes gave %+v", synced.Result.Announcements)
	}
	// Without the newest one, the sync takes an old one that it left out before.
	unreadTypes(t, s.Service, s.captain)
	s.ctfd.SetAnnouncements(onSite[:len(onSite)-1]...)
	if synced := s.sync(t); synced.Result.Announcements != (model.SyncedAnnouncements{Added: 1, Withdrawn: 1}) {
		t.Errorf("the sync without the newest gave %+v", synced.Result.Announcements)
	}
	if told := unreadTypes(t, s.Service, s.captain); told != nil {
		t.Errorf("an old announcement told of %q", told)
	}
	// Those of the sync leave the members their own.
	addAnnouncement(t, s.Service, s.captain, s.competition.ID, "By hand")
}

// JSON holds no year below 0, so a stored one would end every request that shows the announcement.
func TestImpossibleAnnouncementTimeIsNoTime(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.ctfd.Override(func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != "/api/v1/notifications" {
			return false
		}
		_, _ = w.Write([]byte(`{"success": true, "data": [
			{"id": 1, "title": "Too early", "content": "RSA", "date": "0000-01-01T00:00:00+23:00"},
			{"id": 2, "title": "Too late", "content": "RSA", "date": "9999-12-31T23:00:00-23:00"}]}`))
		return true
	})
	s.sync(t)
	announcements := s.announcements(t)
	if _, err := json.Marshal(announcements); err != nil {
		t.Fatal(err)
	}
	for _, a := range announcements {
		if a.ExternalAt != nil || a.PublishedAt.Year() < 1970 {
			t.Errorf("%q has the time %v and was published at %v", a.Title, a.ExternalAt, a.PublishedAt)
		}
	}
}

// A server that stops between two transactions of a sync must neither lose the notification nor send it twice,
// and a first sync that stops stays the first.
func TestInterruptedSyncNotifiesOnce(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	var onSite []ctfdtest.Announcement
	var listed []ctfd.Announcement
	publish := func(ids ...int64) {
		for _, id := range ids {
			a := onCTFd(id, fmt.Sprint("Number ", id), "Text")
			onSite = append(onSite, a)
			listed = slices.Insert(listed, 0, ctfd.Announcement{ID: fmt.Sprint(id), Title: a.Title, Text: a.Content, At: &a.At})
		}
		s.ctfd.SetAnnouncements(onSite...)
	}
	// breakOff commits only the first transactions of saving the list, each with one change: first one for each stored
	// announcement, then one for each new one.
	breakOff := func(transactions int) {
		t.Helper()
		source, err := s.CTFdSource(t.Context(), s.captain, s.competition.ID)
		if err != nil {
			t.Fatal(err)
		}
		merge, err := s.planAnnouncements(t.Context(), source, listed)
		if err != nil {
			t.Fatal(err)
		}
		s.maxSyncWriteTime = 0
		for range transactions {
			err := s.write(t.Context(), func(tx *store.Tx) error {
				_, err := s.mergeAnnouncements(tx, s.competition.ID, merge)
				return err
			})
			if err != nil {
				t.Fatal(err)
			}
		}
		s.maxSyncWriteTime = time.Hour
	}
	expect := func(when string, count int, want ...model.EventType) {
		t.Helper()
		if got := unreadTypes(t, s.Service, s.captain); !slices.Equal(got, want) {
			t.Errorf("%s: told of %q, want %q", when, got, want)
		}
		if got := len(s.announcements(t)); got != count {
			t.Errorf("%s: there are %d announcements, want %d", when, got, count)
		}
	}

	publish(1, 2)
	breakOff(1)
	expect("first sync broken off", 1)
	s.sync(t)
	expect("first sync done", 2, model.EventChallengesImported)

	publish(3, 4, 5)
	breakOff(3)
	expect("three broken off", 3)
	s.sync(t)
	expect("three done", 5, model.EventAnnouncementsImported)
	if imported := notificationsOf(t, s.Service, s.captain).Notifications[0]; imported.Event.Data["count"] != float64(3) {
		t.Errorf("the event for three has %v", imported.Event.Data)
	}

	publish(6, 7)
	breakOff(6)
	s.sync(t)
	expect("one left after a break", 7, model.EventAnnouncementsImported)
	s.sync(t)
	expect("sync without a change", 7)
}

// The announcements of the old CTFd must not come under a connection that was saved while they were read.
func TestAnnouncementsOfReplacedConnectionAreRefused(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	s.sync(t)
	source, err := s.CTFdSource(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	var sealed []byte
	err = s.store.Read(t.Context(), func(tx *store.Tx) (err error) {
		sealed, err = tx.SealedCTFdCredential(s.competition.ID)
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.SetCTFdSource(t.Context(), s.captain, s.competition.ID, tokenInput(newCTFd(t))); err != nil {
		t.Fatal(err)
	}
	reading := announcementReading{listed: []ctfd.Announcement{{ID: "1", Title: "Of the old CTFd", At: &announcedAt}}}
	if _, err := s.saveAnnouncements(t.Context(), source, sealed, reading); !errors.Is(err, ErrCTFdSourceChanged) {
		t.Errorf("saving got %v", err)
	}
	s.expectAnnounced(t, "after the change")
}

// A challenge can get the name that an announcement holds after that was synced.
func TestRenamedChallengeGetsItsAnnouncement(t *testing.T) {
	t.Parallel()
	s := newSyncedTeam(t, baseChallenges()...)
	draft := model.Challenge{CompetitionID: s.competition.ID, Name: "Warmup"}
	challenge, err := s.CreateChallenge(t.Context(), s.captain, draft)
	if err != nil {
		t.Fatal(err)
	}
	s.ctfd.SetAnnouncements(onCTFd(1, "Down", "Sequel 3 restarts."))
	start := time.Now()
	after := func(hours time.Duration) {
		s.store.Now = func() time.Time { return start.Add(hours * time.Hour) }
	}
	s.sync(t)
	after(1)
	s.sync(t)
	after(2)
	edit := model.ChallengeEdit{Version: challenge.Version, Name: new("Sequel 3")}
	if _, err := s.EditChallenge(t.Context(), s.captain, challenge.ID, edit); err != nil {
		t.Fatal(err)
	}
	s.sync(t)
	s.expectAnnounced(t, "after the rename", "Down: Sequel 3")
}
