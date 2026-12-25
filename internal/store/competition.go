package store

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const competitionSummaryColumns = `c.id, c.team_id, c.handle, c.name, c.starts_at, c.ends_at, c.format, c.version,
	(SELECT count(*) FROM challenges WHERE competition_id = c.id AND state = 'solved'),
	(SELECT count(*) FROM challenges WHERE competition_id = c.id)`

func (t *Tx) CreateCompetition(c model.Competition) (id string, err error) {
	links, err := json.Marshal(c.Links)
	if err != nil {
		return "", err
	}
	id = newID()
	return id, t.exec(`INSERT INTO competitions (id, team_id, handle, name, starts_at, ends_at, format,
		website, ctftime_url, weight, flag_format, team_size, links, description)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, c.TeamID, c.Handle, c.Name, unixOrNull(c.StartsAt), unixOrNull(c.EndsAt), c.Format,
		c.Website, c.CTFtimeURL, c.Weight, c.FlagFormat, c.TeamSize, string(links), c.Description)
}

func (t *Tx) UpdateCompetition(c model.Competition) error {
	links, err := json.Marshal(c.Links)
	if err != nil {
		return err
	}
	return t.exec(`UPDATE competitions SET handle = ?, name = ?, starts_at = ?, ends_at = ?, format = ?,
		website = ?, ctftime_url = ?, weight = ?, flag_format = ?, team_size = ?, links = ?, description = ?, version = ?
		WHERE id = ?`,
		c.Handle, c.Name, unixOrNull(c.StartsAt), unixOrNull(c.EndsAt), c.Format,
		c.Website, c.CTFtimeURL, c.Weight, c.FlagFormat, c.TeamSize, string(links), c.Description, c.Version, c.ID)
}

func (t *Tx) DeleteCompetition(competitionID string) error {
	if err := t.releaseContent("h.competition_id = ?", competitionID); err != nil {
		return err
	}
	return t.exec("DELETE FROM competitions WHERE id = ?", competitionID)
}

func (t *Tx) Competition(competitionID string) (c model.Competition, err error) {
	var links string
	err = scanCompetitionSummary(t.row("SELECT "+competitionSummaryColumns+`,
		c.website, c.ctftime_url, c.weight, c.flag_format, c.team_size, c.links, c.description
		FROM competitions c WHERE c.id = ?`, competitionID), &c.CompetitionSummary,
		&c.Website, &c.CTFtimeURL, &c.Weight, &c.FlagFormat, &c.TeamSize, &links, &c.Description)
	if err != nil {
		return model.Competition{}, err
	}
	err = json.Unmarshal([]byte(links), &c.Links)
	return c, err
}

func (t *Tx) CompetitionByHandle(teamID, handle string) (competitionID string, err error) {
	err = t.row("SELECT id FROM competitions WHERE team_id = ? AND handle = ?", teamID, handle).Scan(&competitionID)
	return competitionID, err
}

func (t *Tx) Competitions(teamID string) ([]model.CompetitionSummary, error) {
	return list(t, func(row scanner, c *model.CompetitionSummary) error {
		return scanCompetitionSummary(row, c)
	}, "SELECT "+competitionSummaryColumns+` FROM competitions c
		WHERE c.team_id = ? ORDER BY c.starts_at DESC NULLS FIRST, c.name COLLATE NOCASE, c.id`, teamID)
}

func scanCompetitionSummary(row scanner, c *model.CompetitionSummary, more ...any) error {
	var startsAt, endsAt sql.NullInt64
	columns := []any{&c.ID, &c.TeamID, &c.Handle, &c.Name, &startsAt, &endsAt, &c.Format, &c.Version, &c.Solved, &c.Total}
	err := row.Scan(append(columns, more...)...)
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
