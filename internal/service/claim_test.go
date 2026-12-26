package service

import (
	"errors"
	"fmt"
	"slices"
	"sync/atomic"
	"testing"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

func addMember(t *testing.T, s *Service, captain Actor, teamID, name string) Actor {
	t.Helper()
	member := addUser(t, s, name)
	if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, teamID)); err != nil {
		t.Fatal(err)
	}
	return member
}

func claimWork(t *testing.T, s *Service, actor Actor, challengeID, note string) model.Claim {
	t.Helper()
	claimed, _, err := s.ClaimWork(t.Context(), actor, challengeID, &note, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	return claimed.Claim
}

// stopClock returns a function that sets the time of the transactions that follow to a time after the start.
func stopClock(s *Service) (setTo func(sinceStart time.Duration)) {
	start := time.Now().Truncate(time.Second)
	// Set while a removal of content can read the clock in the background.
	var elapsed atomic.Int64
	s.store.Now = func() time.Time { return start.Add(time.Duration(elapsed.Load())) }
	return func(sinceStart time.Duration) { elapsed.Store(int64(sinceStart)) }
}

func lastSeq(t *testing.T, s *Service, actor Actor, teamID string) int64 {
	t.Helper()
	events := eventsAfter(t, s, actor, teamID, 0)
	return events[len(events)-1].Seq
}

func eventTypes(events []model.Event) (types []model.EventType) {
	for _, event := range events {
		types = append(types, event.Type)
	}
	return types
}

func TestExpiredClaimEndsOnce(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	expired := claimWork(t, s, captain, challenge.ID, "Leak libc")
	long := int64(120)
	active, _, err := s.ClaimWork(t.Context(), member, challenge.ID, nil, nil, &long)
	if err != nil {
		t.Fatal(err)
	}
	cursor := lastSeq(t, s, captain, teamID)
	setClock(61 * time.Minute)

	// No write has ended the claim yet.
	board, err := s.Board(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	onBoard := board.Challenges[0]
	if len(onBoard.Claims) != 1 || onBoard.Claims[0].ID != active.Claim.ID {
		t.Errorf("the board shows claims %+v, want only %s", onBoard.Claims, active.Claim.ID)
	}
	if onBoard.LastClaimEndedAt == nil || !onBoard.LastClaimEndedAt.Equal(expired.ExpiresAt) {
		t.Errorf("the last claim ended at %v, want %v", onBoard.LastClaimEndedAt, expired.ExpiresAt)
	}
	read, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	if first := read.Claims[0]; first.EndReason == nil || *first.EndReason != model.ClaimExpired {
		t.Errorf("the challenge shows the expired claim as %+v", first)
	}

	if _, err := s.RenewClaim(t.Context(), captain, expired.ID); !errors.Is(err, ErrClaimEnded) {
		t.Errorf("renewing the expired claim got %v", err)
	}
	if again := claimWork(t, s, captain, challenge.ID, "Leak libc"); again.ID == expired.ID {
		t.Error("a new claim reused the expired one")
	}
	claimWork(t, s, captain, challenge.ID, "Leak libc")
	got := eventTypes(eventsAfter(t, s, captain, teamID, cursor))
	want := []model.EventType{model.EventClaimExpired, model.EventClaimed, model.EventClaimRenewed}
	if !slices.Equal(got, want) {
		t.Errorf("the events after the expiry are %v, want %v", got, want)
	}
}

func TestWriteReadsClockOnce(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge := createChallenge(t, s, captain, teamID)
	claim := claimWork(t, s, captain, challenge.ID, "Leak libc")

	// The claim is active at the first reading and expired at every later one.
	next := claim.ExpiresAt.Add(-time.Second)
	s.store.Now = func() time.Time {
		now := next
		next = next.Add(2 * time.Second)
		return now
	}
	if _, renewed, err := s.ClaimWork(t.Context(), captain, challenge.ID, nil, nil, nil); err != nil || !renewed {
		t.Errorf("a claim on the last second of the own one got renewed %t, %v", renewed, err)
	}
}

// addShortClaims gives the challenge claims of new users that expire before a claim with the default minutes.
func addShortClaims(t *testing.T, s *Service, challengeID string, count int) {
	t.Helper()
	started := s.store.Now()
	err := s.store.Write(t.Context(), func(tx *store.Tx) error {
		for i := range count {
			claim := model.Claim{ChallengeID: challengeID, Minutes: 5, StartedAt: started, ExpiresAt: started.Add(5 * time.Minute)}
			userID, err := tx.CreateUser(model.User{Name: fmt.Sprint("user", i)}, "no password")
			if err != nil {
				return err
			}
			claim.Actor.User.ID = userID
			if _, err := tx.CreateClaim(claim); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

func TestClaimAfterMoreExpiredThanOneWriteEnds(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge, crowded := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	addShortClaims(t, s, crowded.ID, maxClaimsEndedByWrite)
	claimWork(t, s, captain, challenge.ID, "Leak libc")
	setClock(time.Hour)

	for range 3 {
		claimWork(t, s, captain, challenge.ID, "Leak libc")
	}
	var expired int
	for _, event := range eventsAfter(t, s, captain, teamID, 0) {
		if event.Type == model.EventClaimExpired {
			expired++
		}
	}
	if want := maxClaimsEndedByWrite + 1; expired != want {
		t.Errorf("%d claims expired with an event, want %d", expired, want)
	}
}

func TestReleaseClaim(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member, teammate := addMember(t, s, captain, teamID, "member"), addMember(t, s, captain, teamID, "teammate")
	challenge := createChallenge(t, s, captain, teamID)
	if _, err := s.MoveChallenge(t.Context(), captain, challenge.ID, "open", "open", "Wait for the hint"); err != nil {
		t.Fatal(err)
	}
	note, minutes := "Leak libc", int64(120)
	if _, _, err := s.ClaimWork(t.Context(), member, challenge.ID, &note, nil, &minutes); err != nil {
		t.Fatal(err)
	}
	claimed, renewed, err := s.ClaimWork(t.Context(), member, challenge.ID, nil, nil, nil)
	if claim := claimed.Claim; err != nil || !renewed || claim.Note != note || claim.Minutes != minutes {
		t.Fatalf("a second claim without fields got %+v, renewed %t, %v", claim, renewed, err)
	}
	claim := claimWork(t, s, member, challenge.ID, "Overwrite the hook")
	claimWork(t, s, teammate, challenge.ID, "Read the binary")
	cursor := lastSeq(t, s, captain, teamID)

	if _, err := s.ReleaseClaim(t.Context(), teammate, claim.ID, ""); !errors.Is(err, ErrForbidden) {
		t.Errorf("a member releasing the claim of another got %v", err)
	}
	if _, err := s.RenewClaim(t.Context(), captain, claim.ID); !errors.Is(err, ErrForbidden) {
		t.Errorf("a captain renewing the claim of another got %v", err)
	}
	for _, release := range []struct {
		by     Actor
		result string
	}{{captain, "Gave up"}, {captain, ""}, {member, "No leak"}, {member, "Leaked after all"}} {
		if _, err := s.ReleaseClaim(t.Context(), release.by, claim.ID, release.result); err != nil {
			t.Fatal(err)
		}
	}

	got, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Claims) != 2 || got.State != model.StateDoing {
		t.Fatalf("the %s challenge has claims %+v, want 2 on a doing one", got.State, got.Claims)
	}
	if first := got.Claims[0]; first.Note != "Overwrite the hook" || first.EndedAt == nil || first.Result != "No leak" {
		t.Errorf("the released claim is %+v", first)
	}
	if second := got.Claims[1]; second.EndedAt != nil {
		t.Errorf("the release ended the claim of the teammate: %+v", second)
	}
	types := eventTypes(eventsAfter(t, s, captain, teamID, cursor))
	if want := []model.EventType{model.EventClaimReleased}; !slices.Equal(types, want) {
		t.Errorf("the events of the releases are %v, want %v", types, want)
	}
}

func TestFinishedChallengeEndsClaims(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	claimWork(t, s, captain, challenge.ID, "Leak libc")
	claimWork(t, s, member, challenge.ID, "Read the binary")

	solved, err := s.MoveChallenge(t.Context(), captain, challenge.ID, model.StateDoing, model.StateSolved, "")
	if err != nil {
		t.Fatal(err)
	}
	for _, claim := range solved.Claims {
		if claim.EndReason == nil || *claim.EndReason != "solved" {
			t.Errorf("the claim of %s on the solved challenge is %+v", claim.Actor.User.Name, claim)
		}
	}
	if _, _, err := s.ClaimWork(t.Context(), member, challenge.ID, nil, nil, nil); !errors.Is(err, ErrChallengeFinished) {
		t.Errorf("a claim on the solved challenge got %v", err)
	}
}

func TestWorkOnChallengeRestartsOwnClaim(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	started := claimWork(t, s, captain, challenge.ID, "")
	claimWork(t, s, member, challenge.ID, "")
	setClock(20 * time.Minute)

	if _, err := s.MoveChallenge(t.Context(), member, challenge.ID, "doing", "stuck", ""); err != nil {
		t.Fatal(err)
	}
	got, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, claim := range got.Claims {
		want := started.ExpiresAt
		if claim.Actor.User.ID == member.user.ID {
			want = want.Add(20 * time.Minute)
		}
		if !claim.ExpiresAt.Equal(want) {
			t.Errorf("the claim of %s expires at %v, want %v", claim.Actor.User.Name, claim.ExpiresAt, want)
		}
	}
}

func TestWorkLeavesExpiredClaimToExpire(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	challenge, crowded := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	// Neither write below gets to end the claim of the captain.
	addShortClaims(t, s, crowded.ID, 2*maxClaimsEndedByWrite)
	claimWork(t, s, captain, challenge.ID, "Leak libc")
	setClock(time.Hour)

	edit := model.ChallengeEdit{Version: challenge.Version, Name: new("Papa pwn")}
	if _, err := s.EditChallenge(t.Context(), captain, challenge.ID, edit); err != nil {
		t.Fatal(err)
	}
	got, _, err := s.Challenge(t.Context(), captain, challenge.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.Claims[0].EndedAt == nil {
		t.Errorf("the edit restarted the expired claim %+v", got.Claims[0])
	}
	if _, err := s.MoveChallenge(t.Context(), captain, challenge.ID, "open", "solved", ""); err != nil {
		t.Fatal(err)
	}
	if got, _, err = s.Challenge(t.Context(), captain, challenge.ID); err != nil {
		t.Fatal(err)
	}
	if reason := got.Claims[0].EndReason; *reason != model.ClaimExpired {
		t.Errorf("the expired claim on the solved challenge ended as %s", *reason)
	}
}

func TestRemovedMemberClaimsEndInThatTeam(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	stopClock(s)
	captain := addUser(t, s, "captain")
	member := addUser(t, s, "member")
	var teams []string
	var challenges []model.Challenge
	for _, handle := range []string{"team", "others"} {
		teamID := addTeamWithHandle(t, s, captain, handle)
		if _, err := s.JoinTeam(t.Context(), member, addInvite(t, s, captain, teamID)); err != nil {
			t.Fatal(err)
		}
		challenge := createChallenge(t, s, captain, teamID)
		claimWork(t, s, member, challenge.ID, "Leak libc")
		claimWork(t, s, captain, challenge.ID, "Read the binary")
		teams, challenges = append(teams, teamID), append(challenges, challenge)
	}
	if err := s.RemoveMember(t.Context(), captain, teams[0], member.user.ID); err != nil {
		t.Fatal(err)
	}

	for i, want := range []int{1, 2} {
		board, err := s.Board(t.Context(), captain, challenges[i].CompetitionID)
		if err != nil {
			t.Fatal(err)
		}
		claims := board.Challenges[0].Claims
		if len(claims) != want || claims[want-1].Actor.User.ID != captain.user.ID {
			t.Errorf("the board of team %d shows claims %+v, want %d with the captain's last", i+1, claims, want)
		}
	}
}

func TestClaimOnFinding(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	member := addMember(t, s, captain, teamID, "member")
	challenge := createChallenge(t, s, captain, teamID)
	for number, reason := range []*model.CloseReason{new(model.ReasonDeadEnd), new(model.CloseReason("invalid")), nil} {
		addFinding(t, s, captain, challenge.ID, "Leaks a pointer")
		if reason == nil {
			continue
		}
		verdict := model.Verdict{Finding: int64(number + 1), Status: model.FindingClosed, Reason: reason, Note: "Filtered"}
		if _, err := s.JudgeFinding(t.Context(), captain, challenge.ID, 1, verdict); err != nil {
			t.Fatal(err)
		}
	}

	if _, _, err := s.ClaimWork(t.Context(), member, challenge.ID, nil, new(new(int64(4))), nil); !errors.Is(err, ErrFindingNotFound) {
		t.Errorf("a claim on a missing finding got %v", err)
	}
	for _, finding := range []int64{3, 2} {
		claimed, _, err := s.ClaimWork(t.Context(), member, challenge.ID, nil, new(&finding), nil)
		if err != nil {
			t.Fatal(err)
		}
		if got := claimed.Claim.Finding; got == nil || *got != finding {
			t.Errorf("the claim on finding %d has finding %v", finding, got)
		}
		if len(claimed.DeadEnds) != 1 || claimed.DeadEnds[0].Number != 1 || claimed.DeadEnds[0].Note != "Filtered" {
			t.Errorf("the dead ends are %+v, want finding 1 with its note", claimed.DeadEnds)
		}
	}
	if _, _, err := s.ClaimWork(t.Context(), member, challenge.ID, nil, new((*int64)(nil)), nil); err != nil {
		t.Fatal(err)
	}
	addFinding(t, s, member, challenge.ID, "Restarts the claim")
	board, err := s.Board(t.Context(), captain, challenge.CompetitionID)
	if err != nil {
		t.Fatal(err)
	}
	claims := slices.DeleteFunc(board.Challenges[0].Claims, func(c model.Claim) bool { return !c.Actor.Is(member.author()) })
	if len(claims) != 1 || claims[0].Finding != nil {
		t.Errorf("the board shows %+v, want one claim of the member on the whole challenge", claims)
	}
}

func TestClaimOnOtherWorkClearsNote(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	captain := addUser(t, s, "captain")
	challenge := createChallenge(t, s, captain, addTeam(t, s, captain))
	first := addFinding(t, s, captain, challenge.ID, "Leaks a pointer").Number
	second := addFinding(t, s, captain, challenge.ID, "Overflows the heap").Number
	whole := new((*int64)(nil))
	for _, step := range []struct {
		note        *string
		finding     **int64
		wantNote    string
		wantFinding *int64
	}{
		{new("Whole challenge"), nil, "Whole challenge", nil},
		{nil, whole, "Whole challenge", nil},
		{nil, new(&first), "", &first},
		{new("Leak libc"), new(&first), "Leak libc", &first},
		{nil, new(&first), "Leak libc", &first},
		{nil, nil, "Leak libc", &first},
		{nil, new(&second), "", &second},
		{new("Groom the heap"), new(&first), "Groom the heap", &first},
		{nil, whole, "", nil},
	} {
		claimed, _, err := s.ClaimWork(t.Context(), captain, challenge.ID, step.note, step.finding, nil)
		if err != nil {
			t.Fatal(err)
		}
		if got := claimed.Claim; got.Note != step.wantNote || !equalPointee(got.Finding, step.wantFinding) {
			t.Errorf("the claim has note %q and finding %v, want %q and %v", got.Note, got.Finding, step.wantNote, step.wantFinding)
		}
	}
}

func TestTeamClaimsLeaveOutExpired(t *testing.T) {
	t.Parallel()
	s := openEmptyService(t)
	setClock := stopClock(s)
	captain := addUser(t, s, "captain")
	teamID := addTeam(t, s, captain)
	expired, active := createChallenge(t, s, captain, teamID), createChallenge(t, s, captain, teamID)
	for challengeID, minutes := range map[string]int64{expired.ID: 5, active.ID: 240} {
		if _, _, err := s.ClaimWork(t.Context(), captain, challengeID, nil, nil, &minutes); err != nil {
			t.Fatal(err)
		}
	}
	setClock(time.Hour)

	claims, err := s.TeamClaims(t.Context(), captain, teamID)
	if err != nil {
		t.Fatal(err)
	}
	if len(claims) != 1 || claims[0].Challenge.ID != active.ID || claims[0].Competition != active.CompetitionID {
		t.Errorf("got %+v, want the claim on %s only", claims, active.ID)
	}
}
