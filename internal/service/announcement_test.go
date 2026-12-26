package service

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func addAnnouncement(t *testing.T, s *Service, actor Actor, competitionID, text string, challengeIDs ...string) model.Announcement {
	t.Helper()
	draft := model.Announcement{Text: text, ChallengeIDs: challengeIDs}
	added, err := s.AddAnnouncement(t.Context(), actor, competitionID, draft)
	if err != nil {
		t.Fatal(err)
	}
	return added
}

// changesOf names the challenge, the type and the change of each event.
func changesOf(events []model.Event) (changes []string) {
	for _, e := range events {
		challenge := "none"
		if e.ChallengeID != nil {
			challenge = *e.ChallengeID
		}
		changes = append(changes, fmt.Sprint(challenge, " ", e.Type, " ", e.Data["change"], " ", e.Data["headline"]))
	}
	slices.Sort(changes)
	return changes
}

// A reader that follows one challenge must learn of every change that concerns it.
func TestAnnouncementChangesReachTheirChallenges(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	kept := createChallenge(t, s, captain, teamID)
	challengeNamed := func(name string) string {
		draft := model.Challenge{CompetitionID: kept.CompetitionID}
		draft.Name = name
		challenge, err := s.CreateChallenge(t.Context(), captain, draft)
		if err != nil {
			t.Fatal(err)
		}
		return challenge.ID
	}
	removed, added := challengeNamed("Removed"), challengeNamed("Added")

	seq := lastSeq(t, s, captain, teamID)
	expect := func(step string, want ...string) {
		t.Helper()
		slices.Sort(want)
		if got := changesOf(eventsAfter(t, s, captain, teamID, seq)); !slices.Equal(got, want) {
			t.Errorf("%s left %q, want %q", step, got, want)
		}
		seq = lastSeq(t, s, captain, teamID)
	}
	edit := func(edit model.AnnouncementEdit, id string) {
		t.Helper()
		if _, err := s.EditAnnouncement(t.Context(), captain, id, edit); err != nil {
			t.Fatal(err)
		}
	}

	down := addAnnouncement(t, s, captain, kept.CompetitionID, "\n Down \nfor hours", removed, kept.ID, kept.ID)
	expect("adding", kept.ID+" announcement_added <nil> Down", removed+" announcement_added <nil> Down")
	edit(model.AnnouncementEdit{Version: 1, Text: new("Up"), ChallengeIDs: &[]string{added, kept.ID}}, down.ID)
	expect("editing", kept.ID+" announcement_edited text Up", added+" announcement_edited linked Up",
		removed+" announcement_edited unlinked Up")
	edit(model.AnnouncementEdit{Version: 2, Text: new("Up")}, down.ID)
	expect("an edit without a change")

	shown, _, err := s.Challenge(t.Context(), captain, removed)
	if err != nil || len(shown.Announcements) != 0 {
		t.Errorf("the unlinked challenge shows %+v, %v", shown.Announcements, err)
	}
	if err := s.DeleteAnnouncement(t.Context(), captain, down.ID); err != nil {
		t.Fatal(err)
	}
	expect("deleting", kept.ID+" announcement_deleted <nil> Up", added+" announcement_deleted <nil> Up")

	rules := addAnnouncement(t, s, captain, kept.CompetitionID, "Rules")
	edit(model.AnnouncementEdit{Version: 1, Text: new("New rules")}, rules.ID)
	expect("an announcement about no challenge",
		"none announcement_added <nil> Rules", "none announcement_edited text New rules")
}

func TestInvalidAnnouncementsRefused(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge, elsewhere := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	first := addAnnouncement(t, s, captain, challenge.CompetitionID, strings.Repeat("a", maxAnnouncementBytes), challenge.ID)
	for _, c := range []struct {
		text       string
		challenges []string
		want       error
	}{
		{" \n", nil, ErrInvalidAnnouncement},
		{strings.Repeat("a", maxAnnouncementBytes+1), nil, ErrInvalidAnnouncement},
		// The user may read this challenge, but it is in another competition.
		{"Down", []string{challenge.ID, elsewhere.ID}, ErrChallengeNotFound},
	} {
		if _, err := s.AddAnnouncement(t.Context(), captain, challenge.CompetitionID, model.Announcement{Text: c.text, ChallengeIDs: c.challenges}); !errors.Is(err, c.want) {
			t.Errorf("adding %.10q about %q got %v, want %v", c.text, c.challenges, err, c.want)
		}
		edit := model.AnnouncementEdit{Version: 1, Text: &c.text, ChallengeIDs: &c.challenges}
		if _, err := s.EditAnnouncement(t.Context(), captain, first.ID, edit); !errors.Is(err, c.want) {
			t.Errorf("editing to %.10q about %q got %v, want %v", c.text, c.challenges, err, c.want)
		}
	}
	if _, err := s.EditAnnouncement(t.Context(), captain, first.ID, model.AnnouncementEdit{Version: 1, Text: new("Theirs")}); err != nil {
		t.Fatal(err)
	}
	mine := model.AnnouncementEdit{Version: 1, Text: new("Mine")}
	if _, err := s.EditAnnouncement(t.Context(), captain, first.ID, mine); !errors.Is(err, ErrVersionConflict) {
		t.Errorf("an edit of the older version got %v", err)
	}
	for range maxAnnouncementsOfCompetition - 1 {
		addAnnouncement(t, s, captain, challenge.CompetitionID, "Up")
	}
	_, err := s.AddAnnouncement(t.Context(), captain, challenge.CompetitionID, model.Announcement{Text: "Up"})
	if !errors.Is(err, ErrAnnouncementLimitReached) {
		t.Errorf("announcement %d got %v", maxAnnouncementsOfCompetition+1, err)
	}
}

func TestAnnouncementTitle(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	titled := func(title string) error {
		draft := model.Announcement{Title: title, Text: "Restarted"}
		_, err := s.AddAnnouncement(t.Context(), captain, challenge.CompetitionID, draft)
		return err
	}
	// A line break or a direction override in a title would disguise the lists and notifications that show it.
	for _, title := range []string{"Down\nfor hours", "Down\u202e", strings.Repeat("題", maxAnnouncementTitleCharacters+1)} {
		if err := titled(title); !errors.Is(err, ErrInvalidAnnouncementTitle) {
			t.Errorf("title %.10q got %v", title, err)
		}
	}
	if err := titled(strings.Repeat("題", maxAnnouncementTitleCharacters)); err != nil {
		t.Errorf("the longest title got %v", err)
	}
}

// Each member learns once of what the organizers said, however many challenges it names, and of no later edit.
func TestAnnouncementNotifiesTeamOnce(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	first := createChallenge(t, s, captain, teamID)
	draft := model.Challenge{CompetitionID: first.CompetitionID}
	draft.Name = "Second"
	second, err := s.CreateChallenge(t.Context(), captain, draft)
	if err != nil {
		t.Fatal(err)
	}
	down := addAnnouncement(t, s, captain, first.CompetitionID, "Down", first.ID, second.ID)
	edit := model.AnnouncementEdit{Version: 1, Text: new("Up")}
	if _, err := s.EditAnnouncement(t.Context(), captain, down.ID, edit); err != nil {
		t.Fatal(err)
	}
	for actor, want := range map[*Actor]int{&captain: 0, &member: 1} {
		page, err := s.Notifications(t.Context(), *actor, "", 0, 10)
		if err != nil || len(page.Notifications) != want || page.Unread != want {
			t.Fatalf("got %+v, %v, want %d notifications", page, err, want)
		}
		if want == 1 && page.Notifications[0].Challenge != nil {
			t.Errorf("the notification names one of two challenges: %+v", page.Notifications[0].Challenge)
		}
	}
}
