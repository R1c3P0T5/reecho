package store

import (
	"database/sql"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const selectAgents = `SELECT a.id, a.team_id, u.id, u.name, a.name, a.read_only, a.competition_id,
	a.created_at, a.expires_at, a.last_used_at, a.revoked_at IS NOT NULL
	FROM agents a JOIN users u ON u.id = a.user_id `

// The parameter is the time of the query.
const agentIsActive = "a.revoked_at IS NULL AND (a.expires_at IS NULL OR a.expires_at > ?) "

func (t *Tx) CreateAgent(tokenHash []byte, a model.Agent) (id string, err error) {
	id = newID()
	return id, t.exec(`INSERT INTO agents
		(id, token_hash, team_id, user_id, name, read_only, competition_id, created_at, expires_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, tokenHash, a.TeamID, a.Owner.ID, a.Name, a.ReadOnly, a.CompetitionID,
		a.CreatedAt.Unix(), unixOrNull(a.ExpiresAt))
}

// Agents returns those of the team whose token works, by owner.
func (t *Tx) Agents(teamID string) ([]model.Agent, error) {
	return list(t, scanAgent, selectAgents+"WHERE a.team_id = ? AND "+agentIsActive+
		"ORDER BY u.name, a.name COLLATE NOCASE, a.id", teamID, t.now.Unix())
}

// AgentsOfUser returns those of the user in every team whose token works.
func (t *Tx) AgentsOfUser(userID string) ([]model.Agent, error) {
	return list(t, scanAgent, selectAgents+"WHERE a.user_id = ? AND "+agentIsActive, userID, t.now.Unix())
}

func (t *Tx) CountAgents(teamID, userID string) (count int, err error) {
	err = t.row("SELECT count(*) FROM agents a WHERE a.team_id = ? AND a.user_id = ? AND "+agentIsActive,
		teamID, userID, t.now.Unix()).Scan(&count)
	return count, err
}

func (t *Tx) Agent(agentID string) (agent model.Agent, err error) {
	err = scanAgent(t.row(selectAgents+"WHERE a.id = ?", agentID), &agent)
	return agent, err
}

func (t *Tx) AgentByToken(tokenHash []byte) (agent model.Agent, err error) {
	err = scanAgent(t.row(selectAgents+"WHERE a.token_hash = ? AND "+agentIsActive, tokenHash, t.now.Unix()), &agent)
	return agent, err
}

// AgentRole returns the role of the owner while the token of the agent works in the team.
func (t *Tx) AgentRole(teamID, agentID string) (role model.Role, err error) {
	err = t.row(`SELECT m.role FROM agents a JOIN memberships m ON m.team_id = a.team_id AND m.user_id = a.user_id
		WHERE a.team_id = ? AND a.id = ? AND `+agentIsActive, teamID, agentID, t.now.Unix()).Scan(&role)
	return role, err
}

func (t *Tx) SetAgentUsed(agentID string) error {
	return t.exec("UPDATE agents SET last_used_at = ? WHERE id = ?", t.now.Unix(), agentID)
}

func (t *Tx) RevokeAgent(agentID string) error {
	t.revokedAgents = append(t.revokedAgents, agentID)
	return t.exec("UPDATE agents SET revoked_at = ? WHERE id = ?", t.now.Unix(), agentID)
}

// RevokedAgents returns those that this transaction revoked.
func (t *Tx) RevokedAgents() []string { return t.revokedAgents }

func scanAgent(row scanner, a *model.Agent) error {
	var createdAt int64
	var expiresAt, lastUsedAt sql.NullInt64
	err := row.Scan(&a.ID, &a.TeamID, &a.Owner.ID, &a.Owner.Name, &a.Name, &a.ReadOnly, &a.CompetitionID,
		&createdAt, &expiresAt, &lastUsedAt, &a.Revoked)
	a.CreatedAt = time.Unix(createdAt, 0).UTC()
	a.ExpiresAt, a.LastUsedAt = timeOrNil(expiresAt), timeOrNil(lastUsedAt)
	return err
}
