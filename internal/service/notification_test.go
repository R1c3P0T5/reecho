package service

import (
	"errors"
	"fmt"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/ctfd/ctfdtest"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func notificationsOf(t *testing.T, s *Service, actor Actor) model.NotificationPage {
	t.Helper()
	page, err := s.Notifications(t.Context(), actor, "", 0, 1000)
	if err != nil {
		t.Fatal(err)
	}
	return page
}

// unreadTypes returns the types of the unread notifications, newest first, and marks them read.
func unreadTypes(t *testing.T, s *Service, actor Actor) (types []model.EventType) {
	t.Helper()
	page := notificationsOf(t, s, actor)
	for _, notification := range page.Notifications {
		if !notification.Read {
			types = append(types, notification.Event.Type)
		}
	}
	if len(types) != page.Unread {
		t.Errorf("%d notifications are unread, but the count is %d", len(types), page.Unread)
	}
	if page.Unread == 0 {
		return nil
	}
	if unread, err := s.ReadNotificationsUpTo(t.Context(), actor, page.Notifications[0].Number); err != nil || unread != 0 {
		t.Fatalf("%d notifications are unread after reading all, %v", unread, err)
	}
	return types
}

func TestNotificationRecipients(t *testing.T) {
	t.Parallel()
	const moved, updated, judged = model.EventChallengeMoved, model.EventChallengeUpdated, model.EventFlagJudged
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	people := map[string]Actor{"captain": captain}
	// Each takes part in the challenge in another way, except the last one.
	for _, name := range []string{"claimer", "finder", "commenter", "saver", "former", "bystander"} {
		people[name] = addMember(t, s, captain, teamID, name)
	}
	laptop := clientOf(t, s, people["saver"], teamID, "laptop")
	challenge := createChallenge(t, s, captain, teamID)
	move := func(actor Actor, from, to model.ChallengeState, note string) error {
		_, err := s.MoveChallenge(t.Context(), actor, challenge.ID, from, to, note)
		return err
	}
	edit := func(version int64, change model.ChallengeEdit) error {
		change.Version = version
		_, err := s.EditChallenge(t.Context(), captain, challenge.ID, change)
		return err
	}
	var flag model.Flag
	judge := func(actor Actor, from, to model.FlagStatus) error {
		_, err := s.JudgeFlag(t.Context(), actor, flag.ID, from, to, "")
		return err
	}
	comment := func(actor Actor) error {
		_, err := s.AddComment(t.Context(), actor, challenge.ID, nil, "Works here")
		return err
	}

	// Those missing in told get nothing.
	for _, step := range []struct {
		name string
		do   func() error
		told map[string]model.EventType
	}{
		{"first claim", func() error { claimWork(t, s, people["claimer"], challenge.ID, "Leak"); return nil }, nil},
		{"first finding", func() error { addFinding(t, s, people["finder"], challenge.ID, "Leaks"); return nil }, nil},
		{"finding of a member who leaves", func() error {
			addFinding(t, s, people["former"], challenge.ID, "Overflows")
			return s.RemoveMember(t.Context(), captain, teamID, people["former"].user.ID)
		}, nil},
		{"first comment", func() error { return comment(people["commenter"]) }, nil},
		{"flag of an agent", func() error { flag = saveFlag(t, s, laptop, challenge.ID, "EOF{leak}"); return nil }, map[string]model.EventType{
			"claimer": moved, "finder": moved, "commenter": moved, "saver": moved,
		}},
		{"rejected flag", func() error { return judge(people["finder"], model.FlagUnsubmitted, model.FlagRejected) }, map[string]model.EventType{
			"saver": judged,
		}},
		{"flag to check again", func() error { return judge(people["finder"], model.FlagRejected, model.FlagUnsubmitted) }, map[string]model.EventType{
			"claimer": moved, "commenter": moved, "saver": judged,
		}},
		{"accepted flag", func() error { return judge(people["finder"], model.FlagUnsubmitted, model.FlagAccepted) }, map[string]model.EventType{
			"claimer": moved, "commenter": moved, "saver": judged,
		}},
		{"solved back to doing", func() error { return move(people["claimer"], model.StateSolved, model.StateDoing, "") }, map[string]model.EventType{
			"finder": moved, "commenter": moved, "saver": moved,
		}},
		{"doing to open", func() error { return move(captain, model.StateDoing, model.StateOpen, "") }, nil},
		{"stuck", func() error { return move(people["saver"], model.StateOpen, model.StateStuck, "") }, map[string]model.EventType{
			"claimer": moved, "finder": moved, "commenter": moved,
		}},
		{"other note on stuck", func() error { return move(captain, model.StateStuck, model.StateStuck, "Needs a leak") }, nil},
		{"new name", func() error { return edit(1, model.ChallengeEdit{Name: new("Renamed")}) }, nil},
		{"new description", func() error { return edit(2, model.ChallengeEdit{Description: new("Overflow it.")}) }, map[string]model.EventType{
			"claimer": updated, "finder": updated, "commenter": updated, "saver": updated,
		}},
		{"second challenge by hand", func() error {
			addChallenge(t, s, captain, challenge.CompetitionID, "Second")
			return nil
		}, nil},
	} {
		if err := step.do(); err != nil {
			t.Fatalf("%s got %v", step.name, err)
		}
		for name, person := range people {
			var want []model.EventType
			if told, ok := step.told[name]; ok {
				want = []model.EventType{told}
			}
			if got := unreadTypes(t, s, person); !slices.Equal(got, want) {
				t.Errorf("%s: %s is told of %q, want %q", step.name, name, got, want)
			}
		}
	}
}

func TestSyncNotifiesOnceOfAddedChallenges(t *testing.T) {
	t.Parallel()
	t.Run("in one transaction", func(t *testing.T) { testSyncNotifications(t, maxSyncWriteTime) })
	t.Run("in many transactions", func(t *testing.T) { testSyncNotifications(t, 0) })
}

func testSyncNotifications(t *testing.T, writeTime time.Duration) {
	s := newSyncedTeam(t, baseChallenges()...)
	s.maxSyncWriteTime = writeTime
	expect := func(when string, want ...model.EventType) {
		t.Helper()
		s.sync(t)
		if got := unreadTypes(t, s.Service, s.captain); !slices.Equal(got, want) {
			t.Errorf("%s: told of %q, want %q", when, got, want)
		}
	}
	expect("first sync", model.EventChallengesImported)
	expect("sync without a change")

	for _, name := range []string{"Baby pwn", "RSA"} {
		s.comment(t, s.challenge(t, name).ID)
	}
	changed := baseChallenges()
	changed[0].Description, changed[0].Solved = "Overflow the heap.", true
	changed[2].Description = "Factor both."
	changed[2].Value++
	s.ctfd.SetChallenges(append(changed, ctfdtest.Challenge{ID: 5, Name: "Late"})...)
	expect("new, solved and changed challenges", model.EventChallengesImported, model.EventChallengeUpdated, model.EventChallengeMoved)

	changed[2].Hints = []ctfdtest.Hint{{ID: 7, Title: "Size", Cost: 50, Content: "The primes are close."}}
	s.ctfd.SetChallenges(changed...)
	expect("new hint", model.EventChallengeUpdated)
	changed[2].Hints[0].Unlocked = true
	s.ctfd.SetChallenges(changed...)
	expect("unlocked hint", model.EventHintsUnlocked)
}

func TestSyncThatBrokeOffIsAnnouncedByTheNext(t *testing.T) {
	t.Parallel()
	s, _ := newFileTeam(t)
	source := s.source(t)
	err := s.writeDuringSync(t, func(tx *store.Tx, _ string) error {
		return tx.ReplaceCTFdSource(source, s.key.Seal(ctfdtest.Token, credentialOwner(source)))
	})
	if !errors.Is(err, ErrCTFdSourceChanged) {
		t.Fatalf("a sync whose connection was replaced got %v", err)
	}
	if got := unreadTypes(t, s.Service, s.captain); len(got) != 0 {
		t.Errorf("the sync that broke off told of %q", got)
	}
	for _, want := range [][]model.EventType{{model.EventChallengesImported}, nil} {
		s.syncOnSchedule(t)
		if got := unreadTypes(t, s.Service, s.captain); !slices.Equal(got, want) {
			t.Errorf("a sync after it told of %q, want %q", got, want)
		}
	}
	board, err := s.Board(t.Context(), s.captain, s.competition.ID)
	if err != nil {
		t.Fatal(err)
	}
	imported := notificationsOf(t, s.Service, s.captain).Notifications[0]
	if count := imported.Event.Data["count"]; count != float64(len(board.Challenges)) {
		t.Errorf("the event counts %v challenges, want %d", count, len(board.Challenges))
	}
}

// mentionIn gives the member one notification about a new challenge, on which the member has commented.
func mentionIn(t *testing.T, s *Service, captain, member Actor, competitionID string) model.Challenge {
	t.Helper()
	challenge := addChallenge(t, s, captain, competitionID, "Baby pwn")
	for actor, text := range map[*Actor]string{&member: "Mine to try", &captain: "@" + member.user.Name + " look"} {
		if _, err := s.AddComment(t.Context(), *actor, challenge.ID, nil, text); err != nil {
			t.Fatal(err)
		}
	}
	return challenge
}

func TestLeavingTeamDeletesItsNotifications(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain, member := addUser(t, s, "captain"), addUser(t, s, "member")
	var teams, competitions []string
	for _, handle := range []string{"first", "second"} {
		teamID := addTeamWithHandle(t, s, captain, handle)
		if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, teamID)); err != nil {
			t.Fatal(err)
		}
		teams, competitions = append(teams, teamID), append(competitions, addCompetition(t, s, captain, teamID).ID)
		mentionIn(t, s, captain, member, competitions[len(competitions)-1])
	}
	seen := notificationsOf(t, s, member).Notifications[0].Number
	expect := func(when string, unread int, wantTeams ...string) {
		t.Helper()
		page := notificationsOf(t, s, member)
		got := []string{}
		for _, notification := range page.Notifications {
			got = append(got, notification.Team.ID)
		}
		if !slices.Equal(got, wantTeams) || page.Unread != unread {
			t.Errorf("%s: %d unread from the teams %q, want %d from %q", when, page.Unread, got, unread, wantTeams)
		}
	}
	expect("in both teams", 2, teams[1], teams[0])

	if err := s.RemoveMember(t.Context(), captain, teams[1], member.user.ID); err != nil {
		t.Fatal(err)
	}
	expect("after the removal", 1, teams[0])
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, teams[1])); err != nil {
		t.Fatal(err)
	}
	expect("back in the team", 1, teams[0])

	// A number that was used again would be read by those who only saw its first notification.
	mentionIn(t, s, captain, member, competitions[1])
	if _, err := s.ReadNotificationsUpTo(t.Context(), member, seen); err != nil {
		t.Fatal(err)
	}
	expect("after reading what the member saw before", 1, teams[1], teams[0])
}

func TestNotificationOfDeletedObjectSaysSo(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	competition := addCompetition(t, s, captain, teamID)
	challenge := mentionIn(t, s, captain, member, competition.ID)
	expect := func(when string, wantCompetition *model.CompetitionName, deleted bool) {
		t.Helper()
		got := notificationsOf(t, s, member).Notifications[0]
		want := model.ChallengeOfNotification{ID: challenge.ID, Name: "Baby pwn", Deleted: deleted}
		if !reflect.DeepEqual(got.Competition, wantCompetition) || *got.Challenge != want {
			t.Errorf("%s: the notification leads to %+v in %+v", when, got.Challenge, got.Competition)
		}
	}
	shown := &model.CompetitionName{ID: competition.ID, Handle: competition.Handle, Name: competition.Name}
	expect("at first", shown, false)
	if err := s.DeleteChallenge(t.Context(), captain, challenge.ID); err != nil {
		t.Fatal(err)
	}
	expect("without the challenge", shown, true)
	if err := s.DeleteCompetition(t.Context(), captain, competition.ID); err != nil {
		t.Fatal(err)
	}
	if page := notificationsOf(t, s, member); len(page.Notifications) != 0 || page.Unread != 0 {
		t.Errorf("the deleted competition still notifies %+v", page)
	}
}

func TestReadingLeavesOtherNotificationsUnread(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member, other := addMember(t, s, captain, teamID, "member"), addMember(t, s, captain, teamID, "other")
	competition := addCompetition(t, s, captain, teamID)
	for range 4 {
		mentionIn(t, s, captain, member, competition.ID)
	}
	mentionIn(t, s, captain, other, competition.ID)

	expect := func(when string, unread int, err error, want ...int64) {
		t.Helper()
		var got []int64
		for _, notification := range notificationsOf(t, s, member).Notifications {
			if !notification.Read {
				got = append(got, notification.Number)
			}
		}
		if err != nil || !slices.Equal(got, want) || unread != len(want) {
			t.Errorf("%s: %d and unread %d, %v, want %d", when, unread, got, err, want)
		}
	}
	unread, err := s.ReadNotification(t.Context(), member, 3)
	expect("one read", unread, err, 4, 2, 1)
	unread, err = s.ReadNotificationsUpTo(t.Context(), member, 2)
	expect("read up to 2", unread, err, 4)
	if _, err := s.ReadNotification(t.Context(), member, 5); !errors.Is(err, ErrNotFound) {
		t.Errorf("reading a missing notification got %v", err)
	}
	if page := notificationsOf(t, s, other); page.Unread != 1 {
		t.Errorf("the other member has %d unread, want 1", page.Unread)
	}
}

func TestFloodKeepsOtherNotifications(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := mentionIn(t, s, captain, member, addCompetition(t, s, captain, teamID).ID)
	for range 3 {
		moveChallenge(t, s, captain, challenge.ID, model.StateOpen, model.StateStuck)
		moveChallenge(t, s, captain, challenge.ID, model.StateStuck, model.StateOpen)
	}
	for version := range int64(3) {
		change := model.ChallengeEdit{Version: version + 1, Description: new(fmt.Sprint("Version ", version))}
		if _, err := s.EditChallenge(t.Context(), captain, challenge.ID, change); err != nil {
			t.Fatal(err)
		}
	}
	want := []model.EventType{model.EventChallengeUpdated, model.EventChallengeMoved, model.EventCommented}
	if got := unreadTypes(t, s, member); !slices.Equal(got, want) {
		t.Errorf("the member is told of %q, want %q", got, want)
	}
	moveChallenge(t, s, captain, challenge.ID, model.StateOpen, model.StateStuck)
	if page := notificationsOf(t, s, member); len(page.Notifications) != 4 || page.Unread != 1 {
		t.Errorf("after another move, %d of %d are unread, want 1 of 4", page.Unread, len(page.Notifications))
	}
}

func TestMentionsOfClientStayUnread(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := mentionIn(t, s, captain, member, addCompetition(t, s, captain, teamID).ID)
	laptop := clientOf(t, s, captain, teamID, "laptop")
	for i := range 3 {
		if _, err := s.AddComment(t.Context(), laptop, challenge.ID, nil, fmt.Sprint("@member look ", i)); err != nil {
			t.Fatal(err)
		}
	}
	want := slices.Repeat([]model.EventType{model.EventCommented}, 4)
	if got := unreadTypes(t, s, member); !slices.Equal(got, want) {
		t.Errorf("the member is told of %q, want %q", got, want)
	}
}

func TestNotificationsInTeamAreBounded(t *testing.T) {
	t.Parallel()
	const more = 3
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, other := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "other")
	member := addMember(t, s, captain, teamID, "member")
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, other)); err != nil {
		t.Fatal(err)
	}
	mentionIn(t, s, captain, member, addCompetition(t, s, captain, other).ID)
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		for number := range maxNotificationsInTeam + more - 1 {
			event := model.Event{TeamID: teamID, Type: model.EventTeamChanged, Data: model.EventData{"name": fmt.Sprint(number)}}
			if err := record(tx, captain, event); err != nil {
				return err
			}
			added := tx.AddedEvents()
			n := store.NewNotification{UserID: member.user.ID, TeamID: teamID, Seq: added[len(added)-1].Seq}
			if err := tx.AddNotification(n); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	// Through the service, which trims those of the team.
	mentionIn(t, s, captain, member, addCompetition(t, s, captain, teamID).ID)
	var numbers []int64
	for before, isLast := int64(0), false; !isLast; {
		page, err := s.Notifications(t.Context(), member, "", before, 200)
		if err != nil {
			t.Fatal(err)
		}
		for _, notification := range page.Notifications {
			numbers = append(numbers, notification.Number)
		}
		before, isLast = numbers[len(numbers)-1], !page.More
	}
	// The first one is of the other team.
	want := []int64{1}
	for number := range int64(maxNotificationsInTeam) {
		want = append(want, 1+more+1+number)
	}
	slices.Reverse(want)
	if !slices.Equal(numbers, want) {
		t.Errorf("the notifications %d are left, want %d", numbers, want)
	}
}

func TestMentionHasExcerptOfComment(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	start := "@member\n\n  the heap "
	_, err := s.AddComment(t.Context(), captain, challenge.ID, nil, start+strings.Repeat("堆", 300))
	if err != nil {
		t.Fatal(err)
	}
	mention := notificationsOf(t, s, member).Notifications[0]
	want := "@member the heap " + strings.Repeat("堆", maxExcerptCharacters-len("@member the heap ")) + "…"
	if mention.Excerpt == nil || *mention.Excerpt != want {
		t.Errorf("the excerpt is %v, want %q", mention.Excerpt, want)
	}
}

func TestVerdictNotifiesAuthorOfFinding(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	laptop := clientOf(t, s, member, teamID, "laptop")
	challenge := createChallenge(t, s, captain, teamID)
	own := addFinding(t, s, member, challenge.ID, "Leaks")
	ofClient := addFinding(t, s, laptop, challenge.ID, "Overflows")

	judge := func(actor Actor, finding model.Finding, version int64, status model.FindingStatus) {
		t.Helper()
		verdict := model.Verdict{Finding: finding.Number, Status: status, Note: "Checked"}
		if status == model.FindingClosed {
			verdict.Reason = new(model.ReasonDeadEnd)
		}
		if _, err := s.JudgeFinding(t.Context(), actor, challenge.ID, version, verdict); err != nil {
			t.Fatal(err)
		}
	}
	expect := func(when string, want ...int64) {
		t.Helper()
		var got []int64
		for _, notification := range notificationsOf(t, s, member).Notifications {
			if !notification.Read && notification.Event.Type == model.EventFindingJudged {
				got = append(got, int64(notification.Event.Data["finding"].(float64)))
			}
		}
		if !slices.Equal(got, want) {
			t.Errorf("%s: verdicts on the findings %d are unread, want %d", when, got, want)
		}
	}
	judge(member, own, 1, model.FindingConfirmed)
	expect("own verdict")
	judge(captain, own, 2, model.FindingOpen)
	judge(captain, ofClient, 1, model.FindingConfirmed)
	expect("of another member", ofClient.Number, own.Number)
	judge(laptop, own, 3, model.FindingClosed)
	expect("of an own client", own.Number, ofClient.Number)
	unreadTypes(t, s, member)
	if _, err := s.UndoVerdict(t.Context(), laptop, challenge.ID, own.Number, 4); err != nil {
		t.Fatal(err)
	}
	expect("withdrawn verdict")
}

func TestNotificationKeepsNoteOfItsEvent(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	// Two verdicts and two judgments, so that the older notification could take the newer note.
	addFinding(t, s, member, challenge.ID, "Leaks")
	addFinding(t, s, member, challenge.ID, "Overflows")
	for number, note := range []string{"first verdict", "second verdict"} {
		verdict := model.Verdict{Finding: int64(number) + 1, Status: model.FindingConfirmed, Note: note}
		if _, err := s.JudgeFinding(t.Context(), captain, challenge.ID, 1, verdict); err != nil {
			t.Fatal(err)
		}
	}
	flag := saveFlag(t, s, member, challenge.ID, "EOF{leak}")
	for _, judgment := range []struct {
		from, to model.FlagStatus
		note     string
	}{
		{model.FlagUnsubmitted, model.FlagRejected, "wrong case"},
		{model.FlagRejected, model.FlagUnsubmitted, "try again"},
	} {
		if _, err := s.JudgeFlag(t.Context(), captain, flag.ID, judgment.from, judgment.to, judgment.note); err != nil {
			t.Fatal(err)
		}
	}
	moveChallenge(t, s, captain, challenge.ID, model.StateReview, model.StateStuck)

	var got []string
	for _, notification := range notificationsOf(t, s, member).Notifications {
		note := "none"
		if notification.Note != nil {
			note = *notification.Note
		}
		got = append(got, fmt.Sprintf("%s: %s", notification.Event.Type, note))
	}
	want := []string{
		"challenge_moved: Need a leak", "flag_judged: try again", "flag_judged: wrong case",
		"finding_judged: second verdict", "finding_judged: first verdict",
	}
	if !slices.Equal(got, want) {
		t.Errorf("the notifications have the notes %q, want %q", got, want)
	}
}

func TestReadingChallengeLeavesTheRestUnread(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	competition := addCompetition(t, s, captain, teamID)
	read := mentionIn(t, s, captain, member, competition.ID)
	mentionIn(t, s, captain, member, competition.ID)
	_, err := s.AddAnnouncement(t.Context(), captain, competition.ID, model.Announcement{
		Text: "Wait", ChallengeIDs: []string{read.ID},
	})
	if err != nil {
		t.Fatal(err)
	}
	seen := notificationsOf(t, s, member).Notifications[0].Number
	if _, err := s.AddComment(t.Context(), captain, read.ID, nil, "@member later"); err != nil {
		t.Fatal(err)
	}
	unread, err := s.ReadChallengeNotificationsUpTo(t.Context(), member, read.ID, seen)
	if err != nil || unread != 3 {
		t.Errorf("%d are unread, %v, want the other challenge, the announcement and the later mention", unread, err)
	}
	for _, notification := range notificationsOf(t, s, member).Notifications {
		isFirstMention := notification.Event.Type == model.EventCommented &&
			*notification.Event.ChallengeID == read.ID && notification.Number <= seen
		if notification.Read != isFirstMention {
			t.Errorf("notification %d is read: %t", notification.Number, notification.Read)
		}
	}
}

func TestFilteredNotificationsPageOverTheirOwn(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	competition := addCompetition(t, s, captain, teamID)
	// Mentions are 1 and 3, the announcement is 2.
	mentionIn(t, s, captain, member, competition.ID)
	if _, err := s.AddAnnouncement(t.Context(), captain, competition.ID, model.Announcement{Text: "Wait"}); err != nil {
		t.Fatal(err)
	}
	mentionIn(t, s, captain, member, competition.ID)
	if _, err := s.ReadNotification(t.Context(), member, 3); err != nil {
		t.Fatal(err)
	}
	for filter, want := range map[model.NotificationFilter][]int64{model.FilterUnread: {2, 1}, model.FilterMentions: {3, 1}} {
		var got []int64
		for before, more := int64(0), true; more; {
			page, err := s.Notifications(t.Context(), member, filter, before, 1)
			if err != nil || page.Unread != 2 || len(page.Notifications) != 1 {
				t.Fatalf("a page of %s holds %+v, %v", filter, page, err)
			}
			before, more = page.Notifications[0].Number, page.More
			got = append(got, before)
		}
		if !slices.Equal(got, want) {
			t.Errorf("the pages of %s hold %d, want %d", filter, got, want)
		}
	}
}
