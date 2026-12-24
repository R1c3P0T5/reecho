package store

import (
	"database/sql"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const selectCompetitions = `SELECT c.id, c.team_id, c.name, c.starts_at, c.ends_at,
	(SELECT count(*) FROM challenges WHERE competition_id = c.id AND state = 'solved'),
	(SELECT count(*) FROM challenges WHERE competition_id = c.id)
	FROM competitions c `

func (t *Tx) CreateCompetition(c model.Competition) (id string, err error) {
	id = newID()
	return id, t.exec("INSERT INTO competitions (id, team_id, name, starts_at, ends_at) VALUES (?, ?, ?, ?, ?)",
		id, c.TeamID, c.Name, unixOrNull(c.StartsAt), unixOrNull(c.EndsAt))
}

func (t *Tx) UpdateCompetition(c model.Competition) error {
	return t.exec("UPDATE competitions SET name = ?, starts_at = ?, ends_at = ? WHERE id = ?",
		c.Name, unixOrNull(c.StartsAt), unixOrNull(c.EndsAt), c.ID)
}

func (t *Tx) DeleteCompetition(competitionID string) error {
	return t.exec("DELETE FROM competitions WHERE id = ?", competitionID)
}

func (t *Tx) Competition(competitionID string) (competition model.Competition, err error) {
	err = scanCompetition(t.row(selectCompetitions+"WHERE c.id = ?", competitionID), &competition)
	return competition, err
}

func (t *Tx) Competitions(teamID string) ([]model.Competition, error) {
	return list(t, scanCompetition, selectCompetitions+
		"WHERE c.team_id = ? ORDER BY c.starts_at DESC NULLS FIRST, c.name COLLATE NOCASE, c.id", teamID)
}

func scanCompetition(row scanner, c *model.Competition) error {
	var startsAt, endsAt sql.NullInt64
	err := row.Scan(&c.ID, &c.TeamID, &c.Name, &startsAt, &endsAt, &c.Solved, &c.Total)
	c.StartsAt, c.EndsAt = timeOrNil(startsAt), timeOrNil(endsAt)
	return err
}

func unixOrNull(t *time.Time) sql.NullInt64 {
	if t == nil {
		return sql.NullInt64{}
	}
	return sql.NullInt64{Int64: t.Unix(), Valid: true}
}

func timeOrNil(seconds sql.NullInt64) *time.Time {
	if !seconds.Valid {
		return nil
	}
	return new(time.Unix(seconds.Int64, 0).UTC())
}
