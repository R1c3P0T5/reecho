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
	viewSelf          action = "view self"
	changeOwnPassword action = "change own password"
	changeOwnName     action = "change own name"
	createTeam        action = "create team"
	viewTeam          action = "view team"
	leaveTeam         action = "leave team"
	editTeam          action = "edit team"
	manageMembers     action = "manage members"
	manageInvites     action = "manage invites"
	editCompetitions  action = "edit competitions"
	deleteCompetition action = "delete competition"
	editChallenges    action = "edit challenges"
	deleteChallenge   action = "delete challenge"
	releaseAnyClaim   action = "release any claim"
	joinTeam          action = "join team"
	manageOwnAgents   action = "manage own agents"
	manageAnyAgent    action = "manage any agent"
	viewSystemLog     action = "view system log"
)

type audience int

const (
	nobody audience = iota
	users
	members
	captains
	administrators
)

var permissions = map[action]struct {
	allowed              audience
	beforePasswordChange bool
}{
	viewSelf:          {allowed: users, beforePasswordChange: true},
	changeOwnPassword: {allowed: users, beforePasswordChange: true},
	changeOwnName:     {allowed: users},
	createTeam:        {allowed: users},
	viewTeam:          {allowed: members},
	leaveTeam:         {allowed: members},
	editTeam:          {allowed: captains},
	manageMembers:     {allowed: captains},
	manageInvites:     {allowed: captains},
	editCompetitions:  {allowed: members},
	deleteCompetition: {allowed: captains},
	editChallenges:    {allowed: members},
	deleteChallenge:   {allowed: captains},
	releaseAnyClaim:   {allowed: captains},
	joinTeam:          {allowed: users},
	manageOwnAgents:   {allowed: members},
	manageAnyAgent:    {allowed: captains},
	viewSystemLog:     {allowed: administrators},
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
	switch permission.allowed {
	case users:
		return nil
	case members, captains:
		if role == noRole {
			return ErrNotFound
		}
		if role == model.RoleCaptain || permission.allowed == members {
			return nil
		}
	case administrators:
		if actor.user.IsAdmin {
			return nil
		}
	}
	return ErrForbidden
}

func authorizeInTeam(tx *store.Tx, actor Actor, act action, teamID string) error {
	role, err := tx.MemberRole(teamID, actor.user.ID)
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		return err
	}
	return authorize(actor, act, role)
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
