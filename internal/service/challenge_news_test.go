package service

import (
	"errors"
	"fmt"
	"testing"
)

func TestChallengeNewsOfOtherTeamNotFound(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain, outsider := addUser(t, s, "captain"), addUser(t, s, "outsider")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	intruder := clientOf(t, s, outsider, addTeamWithHandle(t, s, outsider, "others"), "laptop")
	s.EventsReceived(intruder, challenge.ID, 0, 1)
	addFinding(t, s, captain, challenge.ID, "Leaks libc")
	if news, err := s.ChallengeNews(t.Context(), intruder, challenge.ID, 5); !errors.Is(err, ErrNotFound) || len(news.Events) > 0 {
		t.Errorf("a client of another team got %d events and %v", len(news.Events), err)
	}
}

func TestPositionsForgottenOnRevocation(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	member := addMember(t, s, captain, teamID, "member")
	revoked, ofRemovedMember := clientOf(t, s, captain, teamID, "laptop"), clientOf(t, s, member, teamID, "tablet")
	for _, client := range []Actor{revoked, ofRemovedMember} {
		s.EventsReceived(client, challenge.ID, 0, 1)
	}
	if err := errors.Join(
		s.RevokeAPIToken(t.Context(), captain, revoked.apiToken.ID),
		s.RemoveMember(t.Context(), captain, teamID, member.user.ID),
	); err != nil {
		t.Fatal(err)
	}
	if left := len(s.seen.clients); left != 0 {
		t.Errorf("%d clients without a working token keep positions", left)
	}
}

func TestPositionsBounded(t *testing.T) {
	t.Parallel()
	var positions eventPositions
	for i := range int64(maxPositionedChallenges + 5) {
		positions.advance("busy", fmt.Sprint(i), 0, i+1)
	}
	if held := len(positions.clients["busy"].challenges); held != maxPositionedChallenges {
		t.Errorf("a client has %d positions, want %d", held, maxPositionedChallenges)
	}
	if _, known := positions.of("busy", fmt.Sprint(maxPositionedChallenges+4)); !known {
		t.Error("the newest position is gone")
	}
	for i := range maxPositionedClients + 5 {
		positions.advance(fmt.Sprint(i), "challenge", 0, 1)
		positions.advanceAll("busy", 0, 1)
	}
	if held := len(positions.clients); held != maxPositionedClients {
		t.Errorf("%d clients have positions, want %d", held, maxPositionedClients)
	}
	if _, known := positions.of("busy", fmt.Sprint(maxPositionedChallenges+4)); !known {
		t.Error("a client in use lost its positions")
	}
}
