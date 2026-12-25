package service

import (
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func addClient(t *testing.T, s *Service, owner Actor, draft model.APIToken) (client model.APIToken, token string) {
	t.Helper()
	client, token, err := s.CreateAPIToken(t.Context(), owner, draft)
	if err != nil {
		t.Fatal(err)
	}
	return client, token
}

func authenticateAPIToken(t *testing.T, s *Service, token string) Actor {
	t.Helper()
	actor, err := s.AuthenticateAPIToken(t.Context(), token, "")
	if err != nil {
		t.Fatal(err)
	}
	return actor
}

func clientOf(t *testing.T, s *Service, owner Actor, teamID, name string) Actor {
	t.Helper()
	_, token := addClient(t, s, owner, model.APIToken{TeamID: teamID, Name: name})
	return authenticateAPIToken(t, s, token)
}

func nameOf(author model.Actor) string {
	if author.Client == nil {
		return author.User.Name
	}
	return author.User.Name + " / " + author.Client.Name
}

func TestInactiveTokenRefused(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	member := addMember(t, s, captain, teamID, "member")
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	revoked, revokedToken := addClient(t, s, member, model.APIToken{TeamID: teamID, Name: "revoked"})
	must(s.RevokeAPIToken(t.Context(), captain, revoked.ID))
	left, leftToken := addClient(t, s, member, model.APIToken{TeamID: teamID, Name: "of a member who came back"})
	must(s.RemoveMember(t.Context(), captain, teamID, member.user.ID))
	_, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, teamID))
	must(err)
	working, workingToken := addClient(t, s, member, model.APIToken{TeamID: teamID, Name: "working"})
	expired, expiredToken := working, "expired"
	expired.Name, expired.ExpiresAt = "expired", new(time.Now().Add(-time.Minute))
	must(s.store.Write(t.Context(), func(tx *store.Tx) (err error) {
		expired.ID, err = tx.CreateAPIToken(hashToken(expiredToken), expired)
		return err
	}))

	for token, client := range map[string]model.APIToken{
		revokedToken: revoked, leftToken: left, expiredToken: expired, workingToken: working,
	} {
		works := client.ID == working.ID
		if authenticateAPIToken(t, s, token).LoggedIn() != works {
			t.Errorf("the token %s works: %t", client.Name, !works)
		}
		// The token ended after the request had started.
		_, err := s.AddComment(t.Context(), Actor{user: member.user, apiToken: &client}, challenge.ID, nil, "Hi")
		if works != (err == nil) || err != nil && !errors.Is(err, ErrNotFound) {
			t.Errorf("a write with the token %s got %v", client.Name, err)
		}
	}
}

func TestMemberManagesOnlyOwnClients(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	ofCaptain, _ := addClient(t, s, captain, model.APIToken{TeamID: teamID, Name: "of captain"})
	ofMember, _ := addClient(t, s, member, model.APIToken{TeamID: teamID, Name: "of member"})
	expectClients := func(actor Actor, want ...string) {
		t.Helper()
		clients, err := s.APITokens(t.Context(), actor, teamID)
		if err != nil {
			t.Fatal(err)
		}
		var got []string
		for _, client := range clients {
			got = append(got, client.Name)
		}
		if !slices.Equal(got, want) {
			t.Errorf("%s sees the clients %q, want %q", actor.user.Name, got, want)
		}
	}

	expectClients(member, "of member")
	expectClients(captain, "of captain", "of member")
	if err := s.RevokeAPIToken(t.Context(), member, ofCaptain.ID); !errors.Is(err, ErrForbidden) {
		t.Errorf("a member who revoked a client of the captain got %v", err)
	}
	if err := s.RevokeAPIToken(t.Context(), captain, ofMember.ID); err != nil {
		t.Fatal(err)
	}
	expectClients(captain, "of captain")
}

func TestClientLimitCountsActiveClientsOfMember(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "others")
	member := addMember(t, s, captain, teamID, "member")
	var last model.APIToken
	for range maxAPITokensOfMember {
		last, _ = addClient(t, s, captain, model.APIToken{TeamID: teamID, Name: "laptop"})
	}
	draft := model.APIToken{TeamID: teamID, Name: "one more"}
	if _, _, err := s.CreateAPIToken(t.Context(), captain, draft); !errors.Is(err, ErrAPITokenLimitReached) {
		t.Errorf("a client above the limit got %v", err)
	}
	addClient(t, s, member, draft)
	addClient(t, s, captain, model.APIToken{TeamID: otherTeamID, Name: "laptop"})
	if err := s.RevokeAPIToken(t.Context(), captain, last.ID); err != nil {
		t.Fatal(err)
	}
	addClient(t, s, captain, draft)
}

func TestRemovalKeepsClientsOfOtherTeams(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "others")
	member := addMember(t, s, captain, teamID, "member")
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, otherTeamID)); err != nil {
		t.Fatal(err)
	}
	addClient(t, s, member, model.APIToken{TeamID: otherTeamID, Name: "laptop"})
	if err := s.RemoveMember(t.Context(), captain, teamID, member.user.ID); err != nil {
		t.Fatal(err)
	}
	if clients, err := s.APITokens(t.Context(), member, otherTeamID); err != nil || len(clients) != 1 {
		t.Errorf("after the removal from one team the other has the clients %+v, %v", clients, err)
	}
}

func TestClientCompetitionOfOtherTeamRefused(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "others")
	competitionID := createChallenge(t, s, captain, otherTeamID).CompetitionID
	_, _, err := s.CreateAPIToken(t.Context(), captain,
		model.APIToken{TeamID: teamID, Name: "laptop", CompetitionID: &competitionID})
	if !errors.Is(err, ErrCompetitionNotFound) {
		t.Errorf("a client for a competition of another team got %v", err)
	}
}

func TestPasswordResetRevokesClients(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID, otherTeamID := addTeam(t, s, captain), addTeamWithHandle(t, s, captain, "others")
	member := addMember(t, s, captain, teamID, "member")
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, otherTeamID)); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{teamID, otherTeamID} {
		addClient(t, s, captain, model.APIToken{TeamID: id, Name: "of captain"})
		addClient(t, s, member, model.APIToken{TeamID: id, Name: "of member"})
	}
	if _, err := s.ResetPassword(t.Context(), "member", "second horse"); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{teamID, otherTeamID} {
		clients, err := s.APITokens(t.Context(), captain, id)
		if err != nil || len(clients) != 1 || clients[0].Name != "of captain" {
			t.Errorf("after the reset the clients are %+v, %v", clients, err)
		}
		events := eventsAfter(t, s, captain, id, 0)
		if last := events[len(events)-1]; last.Type != model.EventAPITokenRevoked || last.Data["name"] != "of member" {
			t.Errorf("the last event is %+v", last)
		}
	}
}

func TestClientRefusedDuringRequiredPasswordChange(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	owner := addUser(t, s, "owner")
	teamID := addTeam(t, s, owner)
	_, token := addClient(t, s, owner, model.APIToken{TeamID: teamID, Name: "laptop"})
	if err := s.store.Write(t.Context(), func(tx *store.Tx) error { return tx.SetPassword(owner.user.ID, "", true) }); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Team(t.Context(), authenticateAPIToken(t, s, token), teamID); !errors.Is(err, ErrPasswordChangeRequired) {
		t.Errorf("a client whose owner must change the password got %v", err)
	}
}

func TestRevocationEndsClaims(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	owner := addUser(t, s, "owner")
	teamID := addTeam(t, s, owner)
	challenge := createChallenge(t, s, owner, teamID)
	laptop, tablet := clientOf(t, s, owner, teamID, "laptop"), clientOf(t, s, owner, teamID, "tablet")
	for _, actor := range []Actor{owner, laptop, tablet} {
		claimWork(t, s, actor, challenge.ID, "")
	}
	expectActive := func(want ...string) {
		t.Helper()
		board, err := s.Board(t.Context(), owner, challenge.CompetitionID)
		if err != nil {
			t.Fatal(err)
		}
		var active []string
		for _, claim := range board.Challenges[0].Claims {
			active = append(active, nameOf(claim.Actor))
		}
		if slices.Sort(active); !slices.Equal(active, want) {
			t.Errorf("the claims are those of %q, want %q", active, want)
		}
	}
	if err := s.RevokeAPIToken(t.Context(), owner, laptop.apiToken.ID); err != nil {
		t.Fatal(err)
	}
	expectActive("owner", "owner / tablet")
	if _, err := s.ResetPassword(t.Context(), "owner", "second horse"); err != nil {
		t.Fatal(err)
	}
	expectActive("owner")
}

func TestClientAndOwnerPermissionsOnObjects(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	owner := addMember(t, s, captain, teamID, "owner")
	laptop, tablet := clientOf(t, s, owner, teamID, "laptop"), clientOf(t, s, owner, teamID, "tablet")
	challenge := createChallenge(t, s, owner, teamID)

	claims := map[string]model.Claim{}
	for _, actor := range []Actor{owner, laptop, tablet} {
		claims[nameOf(actor.author())] = claimWork(t, s, actor, challenge.ID, "")
	}
	for name, claim := range claims {
		if got := nameOf(claim.Actor); got != name {
			t.Errorf("the claim of %s is that of %s", name, got)
		}
	}
	if _, err := s.RenewClaim(t.Context(), owner, claims["owner / laptop"].ID); !errors.Is(err, ErrForbidden) {
		t.Errorf("an owner who renewed the claim of a client got %v", err)
	}
	for _, name := range []string{"owner", "owner / tablet"} {
		if _, err := s.ReleaseClaim(t.Context(), laptop, claims[name].ID, ""); !errors.Is(err, ErrForbidden) {
			t.Errorf("a client that released the claim of %s got %v", name, err)
		}
	}
	ofCaptain := clientOf(t, s, captain, teamID, "of captain")
	if _, err := s.ReleaseClaim(t.Context(), ofCaptain, claims["owner"].ID, ""); !errors.Is(err, ErrForbidden) {
		t.Errorf("a client of the captain that released the claim of a member got %v", err)
	}
	if _, err := s.ReleaseClaim(t.Context(), owner, claims["owner / laptop"].ID, ""); err != nil {
		t.Errorf("an owner who released the claim of a client got %v", err)
	}

	for _, claim := range claims {
		claim.ExpiresAt = time.Now().Add(time.Minute)
		if err := s.store.Write(t.Context(), func(tx *store.Tx) error { return tx.UpdateClaim(claim) }); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.AddComment(t.Context(), tablet, challenge.ID, nil, "Hi"); err != nil {
		t.Fatal(err)
	}
	board, err := s.Board(t.Context(), owner, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	for _, claim := range board.Challenges[0].Claims {
		restarted := time.Until(claim.ExpiresAt) > 2*time.Minute
		if name := nameOf(claim.Actor); restarted != (name == "owner / tablet") {
			t.Errorf("a comment of the tablet restarted the claim of %s: %t", name, restarted)
		}
	}

	for i, actor := range []Actor{owner, tablet, laptop} {
		number := addFinding(t, s, actor, challenge.ID, "Leaks a pointer").Number
		_, err := s.EditFinding(t.Context(), laptop, challenge.ID, number, model.FindingEdit{Version: 1, Title: new("Mine")})
		if want := []error{ErrForbidden, ErrForbidden, nil}[i]; !errors.Is(err, want) {
			t.Errorf("a client that edited the finding of %s got %v, want %v", nameOf(actor.author()), err, want)
		}
	}

	verdict := model.Verdict{Finding: 1, Status: model.FindingConfirmed, Note: "Seen"}
	for i, c := range []struct {
		judge, undoer Actor
		refused       []Actor
	}{
		{judge: owner, undoer: owner, refused: []Actor{tablet, laptop}},
		{judge: laptop, undoer: laptop, refused: []Actor{tablet}},
		{judge: laptop, undoer: owner, refused: []Actor{captain, tablet}},
	} {
		judged, err := s.JudgeFinding(t.Context(), c.judge, challenge.ID, int64(1+2*i), verdict)
		if err != nil {
			t.Fatal(err)
		}
		of := nameOf(c.judge.author())
		for _, actor := range c.refused {
			if _, err := s.UndoVerdict(t.Context(), actor, challenge.ID, 1, judged.Version); !errors.Is(err, ErrUndoNotAllowed) {
				t.Errorf("%s who undid the verdict of %s got %v", nameOf(actor.author()), of, err)
			}
		}
		if _, err := s.UndoVerdict(t.Context(), c.undoer, challenge.ID, 1, judged.Version); err != nil {
			t.Errorf("%s who undid the verdict of %s got %v", nameOf(c.undoer.author()), of, err)
		}
	}
}

func TestChangesRecordClient(t *testing.T) {
	t.Parallel()
	const want = "owner / laptop"
	s := openEmptyService(t)
	owner := addUser(t, s, "owner")
	teamID := addTeam(t, s, owner)
	laptop := clientOf(t, s, owner, teamID, "laptop")
	competitionID := createChallenge(t, s, owner, teamID).CompetitionID
	cursor := lastSeq(t, s, owner, teamID)
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}

	draft := model.Challenge{CompetitionID: competitionID}
	draft.Name = "Baby pwn"
	challenge, err := s.CreateChallenge(t.Context(), laptop, draft)
	must(err)
	_, err = s.EditChallenge(t.Context(), laptop, challenge.ID, model.ChallengeEdit{Version: 1, Name: new("Papa pwn")})
	must(err)
	claim := claimWork(t, s, laptop, challenge.ID, "")
	claim.ExpiresAt = time.Now().Add(-time.Minute)
	must(s.store.Write(t.Context(), func(tx *store.Tx) error { return tx.UpdateClaim(claim) }))
	addFinding(t, s, laptop, challenge.ID, "Leaks a pointer")
	_, err = s.EditFinding(t.Context(), laptop, challenge.ID, 1, model.FindingEdit{Version: 1, Title: new("Leaks libc")})
	must(err)
	_, err = s.JudgeFinding(t.Context(), laptop, challenge.ID, 2, model.Verdict{Finding: 1, Status: "confirmed", Note: "Seen"})
	must(err)
	_, err = s.AddComment(t.Context(), laptop, challenge.ID, nil, "Hi")
	must(err)
	flag := saveFlag(t, s, laptop, challenge.ID, "EOF{leak}")

	for _, event := range eventsAfter(t, s, owner, teamID, cursor) {
		if got := nameOf(event.Actor); got != want {
			t.Errorf("%s names %s", event.Type, got)
		}
	}
	challenge, _, err = s.Challenge(t.Context(), owner, challenge.ID)
	must(err)
	revisions, err := s.FindingRevisions(t.Context(), owner, challenge.ID, 1)
	must(err)
	history, err := s.ClaimHistory(t.Context(), owner, competitionID, time.Time{})
	must(err)
	if claimer := history.Claims[0].ClientID; claimer == nil || *claimer != laptop.apiToken.ID {
		t.Errorf("the claim history names the client %v", claimer)
	}
	for _, actor := range history.Actors {
		if wrote := actor.LastEventAt != nil; !wrote {
			t.Errorf("the claim history misses the writes of %s", nameOf(actor.Actor))
		}
	}
	if len(history.Actors) != 2 {
		t.Errorf("the claim history has the actors %+v, want the owner and the client", history.Actors)
	}
	finding := challenge.Findings[0]
	for change, author := range map[string]model.Actor{
		"claim": challenge.Claims[0].Actor, "finding": finding.Actor, "edit": finding.LastEdit.Actor,
		"revision": revisions[0].Replaced.Actor, "verdict": finding.Verdicts[0].Actor, "comment": challenge.Comments[0].Actor,
		"flag": flag.Actor,
	} {
		if got := nameOf(author); got != want {
			t.Errorf("the %s names %s", change, got)
		}
	}
}

func TestClientLimitedToCompetition(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	inside, outside := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	_, token := addClient(t, s, captain, model.APIToken{TeamID: teamID, Name: "laptop", CompetitionID: &inside.CompetitionID})
	laptop := authenticateAPIToken(t, s, token)
	claimWork(t, s, captain, inside.ID, "")
	claimWork(t, s, captain, outside.ID, "")
	expect := func(when string, wantCompetitions int) {
		t.Helper()
		claims, err := s.TeamClaims(t.Context(), laptop, teamID)
		if err != nil {
			t.Fatal(err)
		}
		if len(claims) != wantCompetitions || len(claims) == 1 && claims[0].Challenge.ID != inside.ID {
			t.Errorf("%s the client sees the claims %+v", when, claims)
		}
		competitions, err := s.Competitions(t.Context(), laptop, teamID)
		if err != nil {
			t.Fatal(err)
		}
		if len(competitions) != wantCompetitions {
			t.Errorf("%s the client sees the competitions %+v, want %d", when, competitions, wantCompetitions)
		}
		ofChallenge, err := s.TeamEvents(t.Context(), laptop, teamID, outside.ID, 0, 100)
		if err != nil {
			t.Fatal(err)
		}
		seen := map[string]bool{}
		for _, event := range append(eventsAfter(t, s, laptop, teamID, 0), ofChallenge.Events...) {
			if event.CompetitionID == nil {
				seen["team"] = true
			} else {
				seen[*event.CompetitionID] = true
			}
		}
		if !seen["team"] || !seen[inside.CompetitionID] || seen[outside.CompetitionID] {
			t.Errorf("%s the client sees events of %v", when, seen)
		}
	}

	expect("at first", 1)
	if err := s.DeleteCompetition(t.Context(), captain, inside.CompetitionID); err != nil {
		t.Fatal(err)
	}
	expect("without its competition", 0)
	if _, _, err := s.Challenge(t.Context(), laptop, outside.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("without its competition the client got %v for another one", err)
	}
}

func TestClientCannotFinishOrReopenChallenge(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	owner := addUser(t, s, "owner")
	teamID := addTeam(t, s, owner)
	laptop := clientOf(t, s, owner, teamID, "laptop")
	challenge := createChallenge(t, s, owner, teamID)
	for _, step := range []struct {
		from, to model.ChallengeState
		allowed  bool
	}{
		{"open", "doing", true},
		{"doing", "stuck", true},
		{"stuck", "review", true},
		{"review", "solved", false},
		{"solved", "review", false},
		{"review", "closed", false},
		{"closed", "open", false},
		{"open", "review", true},
	} {
		_, err := s.MoveChallenge(t.Context(), laptop, challenge.ID, step.from, step.to, "Note")
		if step.allowed && err != nil || !step.allowed && !errors.Is(err, ErrForbidden) {
			t.Errorf("a client moving from %s to %s got %v", step.from, step.to, err)
		}
		if step.allowed {
			continue
		}
		if _, err := s.MoveChallenge(t.Context(), owner, challenge.ID, step.from, step.to, "Note"); err != nil {
			t.Fatal(err)
		}
	}
}
