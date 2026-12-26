package service

import (
	"context"
	"errors"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

var (
	ErrUnauthenticated        = errors.New("log in first")
	ErrPasswordChangeRequired = errors.New("change the password first")
	ErrForbidden              = errors.New("this account may not do that")
	// ErrNotFound answers for a missing object and for one of another team alike.
	ErrNotFound = store.ErrNotFound
)

type action string

const (
	logOut               action = "log out"
	viewSelf             action = "view self"
	manageOwnSessions    action = "manage own sessions"
	changeOwnPassword    action = "change own password"
	changeOwnName        action = "change own name"
	changeOwnSpecialties action = "change own specialties"
	changeOwnProfile     action = "change own profile"
	createTeam           action = "create team"
	viewTeam             action = "view team"
	leaveTeam            action = "leave team"
	viewMemberHistory    action = "view member history"
	editTeam             action = "edit team"
	deleteTeam           action = "delete team"
	restoreTeam          action = "restore team"
	viewDeletedTeams     action = "view deleted teams"
	manageMembers        action = "manage members"
	manageInvites        action = "manage invites"
	editCompetitions     action = "edit competitions"
	deleteCompetition    action = "delete competition"
	restoreCompetition   action = "restore competition"
	editAnnouncements    action = "edit announcements"
	editChallenges       action = "edit challenges"
	finishChallenge      action = "move a challenge into or out of solved and closed"
	deleteChallenge      action = "delete challenge"
	deleteFile           action = "delete file"
	editAnyFinding       action = "edit any finding"
	judgeFlag            action = "judge a flag"
	nameWriteupAuthor    action = "name writeup author"
	completeWriteup      action = "complete writeup"
	viewOwnWriteups      action = "view own writeups"
	releaseAnyClaim      action = "release any claim"
	viewCTFd             action = "view CTFd connection"
	manageCTFd           action = "manage CTFd connection"
	syncCTFd             action = "sync with CTFd"
	linkToCTFd           action = "link a challenge to CTFd"
	joinTeam             action = "join team"
	readNotifications    action = "read notifications"
	manageOwnAPITokens   action = "manage own API tokens" //nolint:gosec // no credential
	manageAnyAPIToken    action = "manage any API token"  //nolint:gosec // no credential
	viewSystemLog        action = "view system log"
	viewSystemStatus     action = "view system status"
	manageUsers          action = "manage users"
)

type audience int

const (
	nobody audience = iota
	users
	members
	captains
	administrators
	// hiddenFromOthers is administrators, for whom alone the object exists.
	hiddenFromOthers
)

// clientAccess says which clients may do what their owner may do.
type clientAccess int

const (
	noClient clientAccess = iota
	writingClient
	anyClient
)

var permissions = map[action]struct {
	allowed              audience
	clients              clientAccess
	beforePasswordChange bool
}{
	logOut:               {allowed: users, beforePasswordChange: true},
	viewSelf:             {allowed: users, beforePasswordChange: true},
	manageOwnSessions:    {allowed: users},
	changeOwnPassword:    {allowed: users, beforePasswordChange: true},
	changeOwnName:        {allowed: users},
	changeOwnSpecialties: {allowed: users},
	changeOwnProfile:     {allowed: users},
	createTeam:           {allowed: users},
	viewTeam:             {allowed: members, clients: anyClient},
	leaveTeam:            {allowed: members},
	viewMemberHistory:    {allowed: members},
	editTeam:             {allowed: captains},
	deleteTeam:           {allowed: captains},
	restoreTeam:          {allowed: captains},
	viewDeletedTeams:     {allowed: users},
	manageMembers:        {allowed: captains},
	manageInvites:        {allowed: captains},
	editCompetitions:     {allowed: members},
	deleteCompetition:    {allowed: captains},
	restoreCompetition:   {allowed: captains},
	editAnnouncements:    {allowed: members},
	editChallenges:       {allowed: members, clients: writingClient},
	finishChallenge:      {allowed: members},
	deleteChallenge:      {allowed: captains},
	deleteFile:           {allowed: members},
	editAnyFinding:       {allowed: members},
	judgeFlag:            {allowed: members},
	nameWriteupAuthor:    {allowed: members},
	completeWriteup:      {allowed: members},
	viewOwnWriteups:      {allowed: users},
	releaseAnyClaim:      {allowed: captains},
	viewCTFd:             {allowed: members},
	manageCTFd:           {allowed: captains},
	syncCTFd:             {allowed: members},
	linkToCTFd:           {allowed: members},
	joinTeam:             {allowed: users},
	readNotifications:    {allowed: users},
	manageOwnAPITokens:   {allowed: members},
	manageAnyAPIToken:    {allowed: captains},
	viewSystemLog:        {allowed: administrators},
	viewSystemStatus:     {allowed: administrators},
	manageUsers:          {allowed: hiddenFromOthers},
}

const noRole model.Role = ""

// authorize takes the role of the actor in the team that owns the object.
func authorize(actor Actor, act action, role model.Role) error {
	if !actor.LoggedIn() {
		return ErrUnauthenticated
	}
	permission := permissions[act]
	if actor.user.PasswordChangeRequired && !permission.beforePasswordChange {
		return ErrPasswordChangeRequired
	}
	if err := permission.allowed.admits(actor, role); err != nil {
		return err
	}
	if actor.apiToken == nil || permission.clients == anyClient ||
		permission.clients == writingClient && !actor.apiToken.ReadOnly {
		return nil
	}
	return ErrForbidden
}

// admits takes a client for its owner.
func (a audience) admits(actor Actor, role model.Role) error {
	switch a {
	case users:
		return nil
	case members, captains:
		if role == noRole {
			return ErrNotFound
		}
		if role == model.RoleCaptain || a == members {
			return nil
		}
	case administrators:
		if actor.user.IsAdmin {
			return nil
		}
	case hiddenFromOthers:
		if !actor.user.IsAdmin {
			return ErrNotFound
		}
		return nil
	}
	return ErrForbidden
}

func authorizeInTeam(tx *store.Tx, actor Actor, act action, teamID string) error {
	role, err := roleInTeam(tx, actor, teamID)
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		return err
	}
	return authorize(actor, act, role)
}

// roleInTeam checks the token of a client again, because it can end after the request has started.
func roleInTeam(tx *store.Tx, actor Actor, teamID string) (model.Role, error) {
	if actor.apiToken != nil {
		return tx.APITokenRole(teamID, actor.apiToken.ID)
	}
	return tx.MemberRole(teamID, actor.user.ID)
}

// authorizeInCompetition is for an object of the competition, which an API token can leave out.
func authorizeInCompetition(tx *store.Tx, actor Actor, act action, teamID, competitionID string) error {
	live, err := tx.HasCompetition(competitionID)
	if err != nil {
		return err
	}
	if !live || !actor.reaches(competitionID) {
		return authorize(actor, act, noRole)
	}
	return authorizeInTeam(tx, actor, act, teamID)
}

// writeAs lets nobody without a login wait for the write lock, and nobody write after the end of the session.
// fn still authorizes the actor.
func (s *Service) writeAs(ctx context.Context, actor Actor, fn func(*store.Tx) error) error {
	if !actor.LoggedIn() {
		return ErrUnauthenticated
	}
	return s.write(ctx, func(tx *store.Tx) error {
		if _, err := currentUser(tx, actor); err != nil {
			return err
		}
		return fn(tx)
	})
}
