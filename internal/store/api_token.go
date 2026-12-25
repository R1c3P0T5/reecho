package store

import (
	"database/sql"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

//nolint:gosec // the query holds no credential
const selectAPITokens = `SELECT a.id, a.team_id, u.id, u.name, a.name, a.read_only, a.competition_id,
	a.created_at, a.expires_at, a.last_used_at, a.revoked_at IS NOT NULL
	FROM agents a JOIN users u ON u.id = a.user_id `

// The parameter is the time of the query.
const (
	apiTokenIsUnended = "a.revoked_at IS NULL AND (a.expires_at IS NULL OR a.expires_at > ?) " //nolint:gosec // no credential
	apiTokenIsActive  = apiTokenIsUnended + "AND a.team_id IN " + liveTeams + " "              //nolint:gosec // no credential
)

func (t *Tx) CreateAPIToken(tokenHash []byte, a model.APIToken) (id string, err error) {
	id = newID()
	return id, t.exec(`INSERT INTO agents
		(id, token_hash, team_id, user_id, name, read_only, competition_id, created_at, expires_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, tokenHash, a.TeamID, a.Owner.ID, a.Name, a.ReadOnly, a.CompetitionID,
		a.CreatedAt.Unix(), unixOrNull(a.ExpiresAt))
}

// APITokens returns those of the team that work, by owner.
func (t *Tx) APITokens(teamID string) ([]model.APIToken, error) {
	return list(t, scanAPIToken, selectAPITokens+"WHERE a.team_id = ? AND "+apiTokenIsActive+
		"ORDER BY u.name, a.name COLLATE NOCASE, a.id", teamID, t.now.Unix())
}

// APITokensOfUser returns those of the user that work, or would work again after the restore of a deleted team.
func (t *Tx) APITokensOfUser(userID string) ([]model.APIToken, error) {
	return list(t, scanAPIToken, selectAPITokens+"WHERE a.user_id = ? AND "+apiTokenIsUnended, userID, t.now.Unix())
}

func (t *Tx) CountAPITokens(teamID, userID string) (count int, err error) {
	err = t.row("SELECT count(*) FROM agents a WHERE a.team_id = ? AND a.user_id = ? AND "+apiTokenIsActive,
		teamID, userID, t.now.Unix()).Scan(&count)
	return count, err
}

func (t *Tx) APIToken(apiTokenID string) (apiToken model.APIToken, err error) {
	err = scanAPIToken(t.row(selectAPITokens+"WHERE a.id = ?", apiTokenID), &apiToken)
	return apiToken, err
}

func (t *Tx) APITokenByHash(tokenHash []byte) (apiToken model.APIToken, err error) {
	err = scanAPIToken(t.row(selectAPITokens+"WHERE a.token_hash = ? AND u.disabled = 0 AND "+apiTokenIsActive, tokenHash, t.now.Unix()), &apiToken)
	return apiToken, err
}

// APITokenRole returns the role of the owner while the token works in the team.
func (t *Tx) APITokenRole(teamID, apiTokenID string) (role model.Role, err error) {
	err = t.row(`SELECT m.role FROM agents a JOIN memberships m ON m.team_id = a.team_id AND m.user_id = a.user_id
		JOIN users u ON u.id = a.user_id AND u.disabled = 0
		WHERE a.team_id = ? AND a.id = ? AND `+apiTokenIsActive, teamID, apiTokenID, t.now.Unix()).Scan(&role)
	return role, err
}

func (t *Tx) SetAPITokenUsed(apiTokenID string) error {
	return t.exec("UPDATE agents SET last_used_at = ? WHERE id = ?", t.now.Unix(), apiTokenID)
}

func (t *Tx) RevokeAPIToken(apiTokenID string) error {
	t.revokedAPITokens = append(t.revokedAPITokens, apiTokenID)
	return t.exec("UPDATE agents SET revoked_at = ? WHERE id = ?", t.now.Unix(), apiTokenID)
}

// RevokedAPITokens returns those that this transaction revoked.
func (t *Tx) RevokedAPITokens() []string { return t.revokedAPITokens }

func scanAPIToken(row scanner, a *model.APIToken) error {
	var createdAt int64
	var expiresAt, lastUsedAt sql.NullInt64
	err := row.Scan(&a.ID, &a.TeamID, &a.Owner.ID, &a.Owner.Name, &a.Name, &a.ReadOnly, &a.CompetitionID,
		&createdAt, &expiresAt, &lastUsedAt, &a.Revoked)
	a.CreatedAt = time.Unix(createdAt, 0).UTC()
	a.ExpiresAt, a.LastUsedAt = timeOrNil(expiresAt), timeOrNil(lastUsedAt)
	return err
}
