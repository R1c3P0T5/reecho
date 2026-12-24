package service

import (
	"errors"
	"slices"
	"testing"

	"github.com/R1c3P0T5/reecho/internal/model"
)

func addAgent(t *testing.T, s *Service, owner Actor, draft model.Agent) (agent model.Agent, token string) {
	t.Helper()
	agent, token, err := s.CreateAgent(t.Context(), owner, draft)
	if err != nil {
		t.Fatal(err)
	}
	return agent, token
}

func TestMemberManagesOnlyOwnAgents(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	ofCaptain, _ := addAgent(t, s, captain, model.Agent{TeamID: teamID, Name: "of captain"})
	ofMember, _ := addAgent(t, s, member, model.Agent{TeamID: teamID, Name: "of member"})
	expectAgents := func(actor Actor, want ...string) {
		t.Helper()
		agents, err := s.Agents(t.Context(), actor, teamID)
		if err != nil {
			t.Fatal(err)
		}
		var got []string
		for _, agent := range agents {
			got = append(got, agent.Name)
		}
		if !slices.Equal(got, want) {
			t.Errorf("%s sees the agents %q, want %q", actor.user.Name, got, want)
		}
	}

	expectAgents(member, "of member")
	expectAgents(captain, "of captain", "of member")
	if err := s.RevokeAgent(t.Context(), member, ofCaptain.ID); !errors.Is(err, ErrForbidden) {
		t.Errorf("a member who revoked an agent of the captain got %v", err)
	}
	if err := s.RevokeAgent(t.Context(), captain, ofMember.ID); err != nil {
		t.Fatal(err)
	}
	expectAgents(captain, "of captain")
}

func TestAgentLimitCountsActiveAgentsOfMember(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "others")
	member := addMember(t, s, captain, teamID, "member")
	var last model.Agent
	for range maxAgentsOfMember {
		last, _ = addAgent(t, s, captain, model.Agent{TeamID: teamID, Name: "laptop"})
	}
	draft := model.Agent{TeamID: teamID, Name: "one more"}
	if _, _, err := s.CreateAgent(t.Context(), captain, draft); !errors.Is(err, ErrAgentLimitReached) {
		t.Errorf("an agent above the limit got %v", err)
	}
	addAgent(t, s, member, draft)
	addAgent(t, s, captain, model.Agent{TeamID: otherTeamID, Name: "laptop"})
	if err := s.RevokeAgent(t.Context(), captain, last.ID); err != nil {
		t.Fatal(err)
	}
	addAgent(t, s, captain, draft)
}

func TestRemovalKeepsAgentsOfOtherTeams(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "others")
	member := addMember(t, s, captain, teamID, "member")
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, otherTeamID)); err != nil {
		t.Fatal(err)
	}
	addAgent(t, s, member, model.Agent{TeamID: otherTeamID, Name: "laptop"})
	if err := s.RemoveMember(t.Context(), captain, teamID, member.user.ID); err != nil {
		t.Fatal(err)
	}
	if agents, err := s.Agents(t.Context(), member, otherTeamID); err != nil || len(agents) != 1 {
		t.Errorf("after the removal from one team the other has the agents %+v, %v", agents, err)
	}
}

func TestAgentCompetitionOfOtherTeamRefused(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "others")
	competitionID := createChallenge(t, s, captain, otherTeamID).CompetitionID
	_, _, err := s.CreateAgent(t.Context(), captain,
		model.Agent{TeamID: teamID, Name: "laptop", CompetitionID: &competitionID})
	if !errors.Is(err, ErrCompetitionNotFound) {
		t.Errorf("an agent for a competition of another team got %v", err)
	}
}

func TestPasswordResetRevokesAgents(t *testing.T) {
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "others")
	member := addMember(t, s, captain, teamID, "member")
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, otherTeamID)); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{teamID, otherTeamID} {
		addAgent(t, s, captain, model.Agent{TeamID: id, Name: "of captain"})
		addAgent(t, s, member, model.Agent{TeamID: id, Name: "of member"})
	}
	if err := s.ResetPassword(t.Context(), "member", "second horse"); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{teamID, otherTeamID} {
		agents, err := s.Agents(t.Context(), captain, id)
		if err != nil || len(agents) != 1 || agents[0].Name != "of captain" {
			t.Errorf("after the reset the agents are %+v, %v", agents, err)
		}
		events := eventsAfter(t, s, captain, id, 0)
		if last := events[len(events)-1]; last.Type != model.EventAgentRevoked || last.Data["name"] != "of member" {
			t.Errorf("the last event is %+v", last)
		}
	}
}
