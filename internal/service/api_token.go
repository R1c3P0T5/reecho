package service

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/R1c3P0T5/reecho/internal/log"
	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

const (
	apiTokenPrefix = "reecho_" //nolint:gosec // only the public part of a token

	maxAPITokensOfMember = 20
)

var (
	ErrInvalidAPITokenExpiry = errors.New("the token must expire in the future, before the year 10000")
	ErrAPITokenLimitReached  = fmt.Errorf("a member can have at most %d active API tokens in a team", maxAPITokensOfMember)
	ErrCompetitionNotFound   = errors.New("the team has no such competition")
)

// CreateAPIToken returns the only copy of the token. The draft holds the team, name, limits and expiry.
func (s *Service) CreateAPIToken(
	ctx context.Context, actor Actor, draft model.APIToken,
) (apiToken model.APIToken, token string, err error) {
	token = apiTokenPrefix + newToken()
	err = s.writeAs(ctx, actor, func(tx *store.Tx) error {
		if err := authorizeInTeam(tx, actor, manageOwnAPITokens, draft.TeamID); err != nil {
			return err
		}
		draft.Owner, draft.CreatedAt = actor.author().User, tx.Now()
		if err := validateAPIToken(tx, &draft); err != nil {
			return err
		}
		count, err := tx.CountAPITokens(draft.TeamID, draft.Owner.ID)
		if err != nil {
			return err
		}
		if count >= maxAPITokensOfMember {
			return ErrAPITokenLimitReached
		}
		id, err := tx.CreateAPIToken(hashToken(token), draft)
		if err != nil {
			return err
		}
		if apiToken, err = tx.APIToken(id); err != nil {
			return err
		}
		return recordAPIToken(tx, actor, apiToken, model.EventAPITokenAdded, model.EventData{
			"token": apiToken.ID, "name": apiToken.Name, "read_only": apiToken.ReadOnly, "expires_at": apiToken.ExpiresAt,
		})
	})
	return apiToken, token, err
}

func validateAPIToken(tx *store.Tx, apiToken *model.APIToken) (err error) {
	if apiToken.Name, err = trimTitle(apiToken.Name); err != nil {
		return err
	}
	if apiToken.ExpiresAt != nil && (!apiToken.ExpiresAt.After(apiToken.CreatedAt) || !hasJSONYear(apiToken.ExpiresAt)) {
		return ErrInvalidAPITokenExpiry
	}
	if apiToken.CompetitionID == nil {
		return nil
	}
	competition, err := tx.Competition(*apiToken.CompetitionID)
	if errors.Is(err, store.ErrNotFound) || err == nil && competition.TeamID != apiToken.TeamID {
		return ErrCompetitionNotFound
	}
	return err
}

// APITokens returns those of the actor, or of every member for a captain.
func (s *Service) APITokens(ctx context.Context, actor Actor, teamID string) (apiTokens []model.APIToken, err error) {
	err = s.store.Read(ctx, func(tx *store.Tx) error {
		role, err := roleInTeam(tx, actor, teamID)
		if err != nil && !errors.Is(err, store.ErrNotFound) {
			return err
		}
		if err := authorize(actor, manageOwnAPITokens, role); err != nil {
			return err
		}
		apiTokens, err = tx.APITokens(teamID)
		if role != model.RoleCaptain {
			apiTokens = slices.DeleteFunc(apiTokens, func(a model.APIToken) bool { return a.Owner.ID != actor.user.ID })
		}
		return err
	})
	return apiTokens, err
}

// RevokeAPIToken succeeds and changes nothing when the token is revoked already.
func (s *Service) RevokeAPIToken(ctx context.Context, actor Actor, apiTokenID string) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		apiToken, err := tx.APIToken(apiTokenID)
		if errors.Is(err, store.ErrNotFound) {
			return authorize(actor, manageOwnAPITokens, noRole)
		}
		if err != nil {
			return err
		}
		act := manageAnyAPIToken
		if apiToken.Owner.ID == actor.user.ID {
			act = manageOwnAPITokens
		}
		if err := authorizeInTeam(tx, actor, act, apiToken.TeamID); err != nil || apiToken.Revoked {
			return err
		}
		return revokeAPIToken(tx, actor, apiToken)
	})
}

func revokeAPITokensOfRemovedMember(tx *store.Tx, actor Actor, teamID, userID string) error {
	apiTokens, err := tx.APITokensOfUser(userID)
	if err != nil {
		return err
	}
	apiTokens = slices.DeleteFunc(apiTokens, func(a model.APIToken) bool { return a.TeamID != teamID })
	return revokeAPITokens(tx, actor, apiTokens)
}

func revokeAPITokens(tx *store.Tx, actor Actor, apiTokens []model.APIToken) error {
	for _, apiToken := range apiTokens {
		if err := revokeAPIToken(tx, actor, apiToken); err != nil {
			return err
		}
	}
	return nil
}

func revokeAPIToken(tx *store.Tx, actor Actor, apiToken model.APIToken) error {
	if err := tx.RevokeAPIToken(apiToken.ID); err != nil {
		return err
	}
	if err := tx.EndClaimsOfClient(apiToken.ID, model.ClaimLeft); err != nil {
		return err
	}
	return recordAPIToken(tx, actor, apiToken, model.EventAPITokenRevoked, model.EventData{
		"token": apiToken.ID, "name": apiToken.Name, "owner": apiToken.Owner.ID,
	})
}

// AuthenticateAPIToken takes the address that the request comes from, or none.
func (s *Service) AuthenticateAPIToken(ctx context.Context, token, address string) (Actor, error) {
	return s.authenticateAPIToken(ctx, hashToken(token), address)
}

func (s *Service) authenticateAPIToken(ctx context.Context, tokenHash []byte, address string) (Actor, error) {
	actor := Actor{tokenHash: tokenHash, address: address}
	var now time.Time
	err := s.store.Read(ctx, func(tx *store.Tx) error {
		now = tx.Now()
		apiToken, err := tx.APITokenByHash(tokenHash)
		if err != nil {
			return err
		}
		actor.apiToken = &apiToken
		actor.user, err = tx.User(apiToken.Owner.ID)
		return err
	})
	if errors.Is(err, store.ErrNotFound) {
		return Actor{address: address}, nil
	}
	if err != nil {
		return Actor{}, err
	}
	if !needsUseRecord(actor.apiToken.LastUsedAt, now) {
		return actor, nil
	}
	err = s.write(ctx, func(tx *store.Tx) error { return tx.SetAPITokenUsed(actor.apiToken.ID) })
	if err != nil && !errors.Is(err, context.Canceled) {
		log.Warn("api_token", "record use of API token %s failed, %v", actor.apiToken.ID, err)
	}
	return actor, nil
}

func recordAPIToken(
	tx *store.Tx, actor Actor, apiToken model.APIToken, change model.EventType, data model.EventData,
) error {
	return record(tx, actor, model.Event{
		TeamID: apiToken.TeamID, Type: change, CompetitionID: apiToken.CompetitionID, Data: data,
	})
}
