package service

import (
	"errors"
	"fmt"
	"testing"
)

func TestChallengeNewsOfOtherTeamNotFound(t *testing.T) {
	s := openEmptyService(t)
	captain, outsider := addUser(t, s, "captain"), addUser(t, s, "outsider")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	intruder := agentOf(t, s, outsider, addTeamWithHandle(t, s, outsider, "others"), "laptop")
	s.EventsReceived(intruder, challenge.ID, 0, 1)
	addFinding(t, s, captain, challenge.ID, "Leaks libc")
	if news, err := s.ChallengeNews(t.Context(), intruder, challenge.ID, 5); !errors.Is(err, ErrNotFound) || len(news.Events) > 0 {
		t.Errorf("an agent of another team got %d events and %v", len(news.Events), err)
	}
}

func TestPositionsForgottenOnRevocation(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	member := addMember(t, s, captain, teamID, "member")
	revoked, ofRemovedMember := agentOf(t, s, captain, teamID, "laptop"), agentOf(t, s, member, teamID, "tablet")
	for _, agent := range []Actor{revoked, ofRemovedMember} {
		s.EventsReceived(agent, challenge.ID, 0, 1)
	}
	if err := errors.Join(
		s.RevokeAgent(t.Context(), captain, revoked.agent.ID),
		s.RemoveMember(t.Context(), captain, teamID, member.user.ID),
	); err != nil {
		t.Fatal(err)
	}
	if left := len(s.seen.agents); left != 0 {
		t.Errorf("%d agents without a working token keep positions", left)
	}
}

func TestPositionsBounded(t *testing.T) {
	var positions eventPositions
	for i := range int64(maxPositionedChallenges + 5) {
		positions.advance("busy", fmt.Sprint(i), 0, i+1)
	}
	if held := len(positions.agents["busy"].challenges); held != maxPositionedChallenges {
		t.Errorf("an agent has %d positions, want %d", held, maxPositionedChallenges)
	}
	if _, known := positions.of("busy", fmt.Sprint(maxPositionedChallenges+4)); !known {
		t.Error("the newest position is gone")
	}
	for i := range maxPositionedAgents + 5 {
		positions.advance(fmt.Sprint(i), "challenge", 0, 1)
		positions.advanceAll("busy", 0, 1)
	}
	if held := len(positions.agents); held != maxPositionedAgents {
		t.Errorf("%d agents have positions, want %d", held, maxPositionedAgents)
	}
	if _, known := positions.of("busy", fmt.Sprint(maxPositionedChallenges+4)); !known {
		t.Error("an agent in use lost its positions")
	}
}
