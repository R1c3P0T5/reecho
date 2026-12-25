package store

import (
	"database/sql"
	"encoding/json"

	"github.com/R1c3P0T5/reecho/internal/model"
)

// SaveCTFdSolve keeps the solve of the challenge that has the ID on CTFd and is solved there.
// It reports whether that changed what is stored.
func (t *Tx) SaveCTFdSolve(competitionID string, ctfdID int64, solve model.CTFdSolve) (changed bool, err error) {
	result, err := t.tx.ExecContext(t.ctx, `INSERT INTO ctfd_solves (challenge_id, account_id, account, solved_at)
		SELECT id, ?, ?, ? FROM challenges WHERE competition_id = ? AND ctfd_id = ? AND ctfd_solved
		ON CONFLICT (challenge_id) DO UPDATE
			SET account_id = excluded.account_id, account = excluded.account, solved_at = excluded.solved_at
			WHERE account_id IS NOT excluded.account_id OR account IS NOT excluded.account
				OR solved_at IS NOT excluded.solved_at`,
		solve.AccountID, solve.Account, unixOrNull(solve.At), competitionID, ctfdID)
	if err != nil {
		return false, err
	}
	rows, err := result.RowsAffected()
	return rows > 0, err
}

// DeleteUnreportedCTFdSolves removes the solves of the challenges that CTFd no longer reports as solved.
func (t *Tx) DeleteUnreportedCTFdSolves(competitionID string) (deleted int, err error) {
	result, err := t.tx.ExecContext(t.ctx, `DELETE FROM ctfd_solves WHERE challenge_id IN
		(SELECT id FROM challenges WHERE competition_id = ? AND NOT ctfd_solved)`, competitionID)
	if err != nil {
		return 0, err
	}
	rows, err := result.RowsAffected()
	return int(rows), err
}

func (t *Tx) DeleteCTFdSolve(challengeID string) error {
	return t.exec("DELETE FROM ctfd_solves WHERE challenge_id = ?", challengeID)
}

// MoveCTFdSolve gives the solve of a challenge to the one that takes its place.
func (t *Tx) MoveCTFdSolve(fromChallengeID, toChallengeID string) error {
	return t.exec("UPDATE OR REPLACE ctfd_solves SET challenge_id = ? WHERE challenge_id = ?",
		toChallengeID, fromChallengeID)
}

// RenameCTFdAccount gives the solves and the member of an account another name, those under the former name only
// where it is given.
func (t *Tx) RenameCTFdAccount(competitionID string, accountID int64, former *string, name string) (renamed int, err error) {
	result, err := t.tx.ExecContext(t.ctx, `UPDATE ctfd_solves SET account = ?
		WHERE account_id = ? AND account IS NOT ? AND account = coalesce(?, account)
			AND challenge_id IN (SELECT id FROM challenges WHERE competition_id = ?)`,
		name, accountID, name, former, competitionID)
	if err != nil {
		return 0, err
	}
	rows, err := result.RowsAffected()
	if err != nil {
		return 0, err
	}
	return int(rows), t.exec(`UPDATE ctfd_account_members SET account = ?
		WHERE competition_id = ? AND account_id = ? AND account = coalesce(?, account)`,
		name, competitionID, accountID, former)
}

func (t *Tx) DeleteCTFdSolves(competitionID string) error {
	return t.exec("DELETE FROM ctfd_solves WHERE challenge_id IN (SELECT id FROM challenges WHERE competition_id = ?)",
		competitionID)
}

// The member of an account is the stored one, else the one with its name, ignoring case.
const selectCTFdSolves = `SELECT s.challenge_id, s.account_id, s.account, s.solved_at,
		coalesce(u.id, ''), coalesce(u.name, ''), coalesce(a.is_chosen, 0)
	FROM ctfd_solves s
	JOIN challenges h ON h.id = s.challenge_id
	JOIN competitions k ON k.id = h.competition_id
	LEFT JOIN ctfd_account_members a ON a.competition_id = h.competition_id AND a.account_id = s.account_id
		AND a.account = s.account COLLATE NOCASE
	LEFT JOIN users u ON u.id = coalesce(a.user_id, (SELECT m.user_id FROM memberships m JOIN users n ON n.id = m.user_id
		WHERE m.team_id = k.team_id AND n.name = s.account)) `

// CTFdSolves returns those of a competition by challenge.
func (t *Tx) CTFdSolves(competitionID string) (map[string]model.CTFdSolve, error) {
	return t.ctfdSolves("WHERE h.competition_id = ?", competitionID)
}

// CTFdSolvesOfChallenges returns those of the challenges, which can be of several competitions.
func (t *Tx) CTFdSolvesOfChallenges(challengeIDs []string) (map[string]model.CTFdSolve, error) {
	encoded, err := json.Marshal(challengeIDs)
	if err != nil {
		return nil, err
	}
	return t.ctfdSolves("WHERE s.challenge_id IN (SELECT value FROM json_each(?))", string(encoded))
}

func (t *Tx) ctfdSolves(where string, argument any) (map[string]model.CTFdSolve, error) {
	solves := map[string]model.CTFdSolve{}
	_, err := list(t, func(row scanner, _ *struct{}) error {
		var challengeID string
		var solve model.CTFdSolve
		var member model.UserIdentity
		var at sql.NullInt64
		err := row.Scan(&challengeID, &solve.AccountID, &solve.Account, &at, &member.ID, &member.Name, &solve.IsChosen)
		solve.At = timeOrNil(at)
		if member.ID != "" {
			solve.Member = &member
		}
		solves[challengeID] = solve
		return err
	}, selectCTFdSolves+where, argument)
	return solves, err
}

// CTFdSolvesByCTFdID returns those of a competition by the ID that the challenge has on CTFd, without members.
func (t *Tx) CTFdSolvesByCTFdID(competitionID string) (map[int64]model.CTFdSolve, error) {
	solves := map[int64]model.CTFdSolve{}
	_, err := list(t, func(row scanner, _ *struct{}) error {
		var ctfdID int64
		var solve model.CTFdSolve
		var at sql.NullInt64
		err := row.Scan(&ctfdID, &solve.AccountID, &solve.Account, &at)
		solve.At = timeOrNil(at)
		solves[ctfdID] = solve
		return err
	}, `SELECT h.ctfd_id, s.account_id, s.account, s.solved_at FROM ctfd_solves s
		JOIN challenges h ON h.id = s.challenge_id WHERE h.competition_id = ? AND h.ctfd_id IS NOT NULL`, competitionID)
	return solves, err
}

// StoreCTFdAccountMatches keeps the member that has the name of an account, so that a later rename leaves the two
// together. It replaces only a member whose account no longer has a solve under the stored name.
func (t *Tx) StoreCTFdAccountMatches(competitionID string) error {
	return t.exec(`INSERT INTO ctfd_account_members (competition_id, account_id, account, team_id, user_id, is_chosen)
		SELECT h.competition_id, s.account_id, s.account, m.team_id, m.user_id, 0
		FROM ctfd_solves s
		JOIN challenges h ON h.id = s.challenge_id
		JOIN competitions k ON k.id = h.competition_id
		JOIN memberships m ON m.team_id = k.team_id
		JOIN users n ON n.id = m.user_id AND n.name = s.account
		WHERE h.competition_id = ?
		ORDER BY s.solved_at DESC
		ON CONFLICT (competition_id, account_id) DO UPDATE
			SET account = excluded.account, user_id = excluded.user_id, is_chosen = 0
			WHERE NOT EXISTS (SELECT 1 FROM ctfd_solves o JOIN challenges c ON c.id = o.challenge_id
				WHERE c.competition_id = excluded.competition_id AND o.account_id = excluded.account_id
					AND o.account = ctfd_account_members.account COLLATE NOCASE)`, competitionID)
}

// ChooseCTFdAccountMember keeps the name that the account has now.
func (t *Tx) ChooseCTFdAccountMember(competitionID, teamID string, account model.CTFdAccount, userID string) error {
	return t.exec(`INSERT INTO ctfd_account_members (competition_id, account_id, account, team_id, user_id, is_chosen)
		VALUES (?, ?, ?, ?, ?, 1)
		ON CONFLICT (competition_id, account_id) DO UPDATE
			SET account = excluded.account, user_id = excluded.user_id, is_chosen = 1`,
		competitionID, account.ID, account.Name, teamID, userID)
}

func (t *Tx) DeleteCTFdAccountMember(competitionID string, accountID int64) error {
	return t.exec("DELETE FROM ctfd_account_members WHERE competition_id = ? AND account_id = ?", competitionID, accountID)
}

func (t *Tx) DeleteCTFdAccountMembers(competitionID string) error {
	return t.exec("DELETE FROM ctfd_account_members WHERE competition_id = ?", competitionID)
}

// SolvedBySync tells which of the solved challenges a sync moved to solved, not a member.
func (t *Tx) SolvedBySync(challengeIDs []string) (map[string]bool, error) {
	encoded, err := json.Marshal(challengeIDs)
	if err != nil {
		return nil, err
	}
	bySync := map[string]bool{}
	_, err = list(t, func(row scanner, _ *struct{}) error {
		var id string
		var isSync bool
		err := row.Scan(&id, &isSync)
		bySync[id] = isSync
		return err
	}, `SELECT i.value, coalesce((SELECT e.user_id IS NULL FROM events e WHERE e.challenge_id = i.value
			AND e.type = 'challenge_moved' AND e.data ->> 'to' = 'solved' AND e.data ->> 'from' <> 'solved'
			ORDER BY e.seq DESC LIMIT 1), 0) FROM json_each(?) i WHERE i.value IS NOT NULL`, string(encoded))
	return bySync, err
}
