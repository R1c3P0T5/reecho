package store

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/R1c3P0T5/reecho/internal/model"
)

const competitionSummaryColumns = `c.id, c.team_id, c.handle, c.name, c.starts_at, c.ends_at, c.format, c.version, c.logo_sha256,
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

func (t *Tx) Competition(competitionID string) (c model.Competition, err error) {
	var links string
	err = scanCompetitionSummary(t.row("SELECT "+competitionSummaryColumns+`,
		c.website, c.ctftime_url, c.weight, c.flag_format, c.team_size, c.links, c.description
		FROM competitions c WHERE c.id = ? AND c.deleted_at IS NULL`, competitionID), &c.CompetitionSummary,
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
		WHERE c.team_id = ? AND c.deleted_at IS NULL ORDER BY c.starts_at DESC NULLS FIRST, c.name COLLATE NOCASE, c.id`, teamID)
}

// CompetitionsByCTFtimeURL holds the competitions of the team that have a CTFtime link, by the link.
func (t *Tx) CompetitionsByCTFtimeURL(teamID string) (map[string]model.LinkedCompetition, error) {
	type row struct {
		url         string
		competition model.LinkedCompetition
	}
	rows, err := list(t, func(scanned scanner, r *row) error {
		return scanned.Scan(&r.url, &r.competition.ID, &r.competition.Handle)
	}, `SELECT ctftime_url, id, handle FROM competitions
		WHERE team_id = ? AND deleted_at IS NULL AND ctftime_url <> ''`, teamID)
	competitions := map[string]model.LinkedCompetition{}
	for _, r := range rows {
		competitions[r.url] = r.competition
	}
	return competitions, err
}

// CompetitionProgress holds no entry for a competition without challenges.
// Without MATERIALIZED, SQLite evaluates the state anew for each count.
func (t *Tx) CompetitionProgress(teamID string) (map[string]model.CompetitionProgress, error) {
	type row struct {
		competitionID string
		progress      model.CompetitionProgress
	}
	rows, err := list(t, func(scanned scanner, r *row) error {
		p := &r.progress
		return scanned.Scan(&r.competitionID, &p.States.Open, &p.States.Doing, &p.States.Stuck, &p.States.Review,
			&p.States.Solved, &p.States.Closed, &p.Points.Solved, &p.Points.Total, &p.ToReview, &p.WriteupsIncomplete)
	}, `WITH challenge AS MATERIALIZED (
			SELECT h.competition_id, h.points, `+stateColumn+` AS state,
				EXISTS (SELECT 1 FROM flags WHERE challenge_id = h.id AND status = 'unsubmitted') AS unsubmitted,
				EXISTS (SELECT 1 FROM writeup_completions WHERE challenge_id = h.id) AS complete
			FROM competitions c JOIN challenges h ON h.competition_id = c.id
			WHERE c.team_id = ?2 AND c.deleted_at IS NULL)
		SELECT competition_id,
			count(*) FILTER (WHERE state = 'open'), count(*) FILTER (WHERE state = 'doing'),
			count(*) FILTER (WHERE state = 'stuck'), count(*) FILTER (WHERE state = 'review'),
			count(*) FILTER (WHERE state = 'solved'), count(*) FILTER (WHERE state = 'closed'),
			coalesce(sum(points) FILTER (WHERE state = 'solved'), 0),
			coalesce(sum(points) FILTER (WHERE state <> 'closed'), 0),
			count(*) FILTER (WHERE state NOT IN ('solved', 'closed') AND (state = 'review' OR unsubmitted)),
			count(*) FILTER (WHERE state = 'solved' AND NOT complete)
		FROM challenge GROUP BY competition_id`, t.now.Unix(), teamID)
	progress := map[string]model.CompetitionProgress{}
	for _, r := range rows {
		progress[r.competitionID] = r.progress
	}
	return progress, err
}

func scanCompetitionSummary(row scanner, c *model.CompetitionSummary, more ...any) error {
	var startsAt, endsAt sql.NullInt64
	columns := []any{&c.ID, &c.TeamID, &c.Handle, &c.Name, &startsAt, &endsAt, &c.Format, &c.Version, &c.Logo, &c.Solved, &c.Total}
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
