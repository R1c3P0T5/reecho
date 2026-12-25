package service

import (
	"context"
	"slices"

	"github.com/R1c3P0T5/reecho/internal/model"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// ChooseCTFdAccountMember gives the solves of a CTFd account to the member, whatever its name.
func (s *Service) ChooseCTFdAccountMember(
	ctx context.Context, actor Actor, competitionID string, accountID string, userID string,
) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, account, err := ctfdAccount(tx, actor, competitionID, accountID)
		if err != nil {
			return err
		}
		if _, err := tx.MemberRole(competition.TeamID, userID); err != nil {
			return err
		}
		if account.IsChosen && account.Member.ID == userID {
			return nil
		}
		// The choice holds for every solve of the ID, also for one that is stored under an earlier name.
		if _, err := tx.RenameCTFdAccount(competitionID, accountID, nil, account.Name); err != nil {
			return err
		}
		if err := tx.ChooseCTFdAccountMember(competitionID, competition.TeamID, account, userID); err != nil {
			return err
		}
		return recordCTFdAccount(tx, actor, competition, accountID)
	})
}

// ResetCTFdAccountMember returns the account to the member with its name.
func (s *Service) ResetCTFdAccountMember(
	ctx context.Context, actor Actor, competitionID string, accountID string,
) error {
	return s.writeAs(ctx, actor, func(tx *store.Tx) error {
		competition, account, err := ctfdAccount(tx, actor, competitionID, accountID)
		if err != nil || !account.IsChosen {
			return err
		}
		if err := tx.DeleteCTFdAccountMember(competitionID, accountID); err != nil {
			return err
		}
		if err := tx.StoreCTFdAccountMatches(competitionID); err != nil {
			return err
		}
		return recordCTFdAccount(tx, actor, competition, accountID)
	})
}

// ctfdAccount authorizes a change of the member of an account, which has to have solved something.
func ctfdAccount(
	tx *store.Tx, actor Actor, competitionID string, accountID string,
) (competition model.Competition, account model.PlatformAccount, err error) {
	if competition, err = authorizeCompetition(tx, actor, manageCTFd, competitionID); err != nil {
		return competition, account, err
	}
	account, err = solvingAccount(tx, competitionID, accountID)
	return competition, account, err
}

func solvingAccount(tx *store.Tx, competitionID string, accountID string) (model.PlatformAccount, error) {
	solves, err := tx.CTFdSolves(competitionID)
	if err != nil {
		return model.PlatformAccount{}, err
	}
	accounts := ctfdAccounts(solves)
	i := slices.IndexFunc(accounts, func(a model.PlatformAccount) bool { return a.ID == accountID })
	if i < 0 {
		return model.PlatformAccount{}, ErrNotFound
	}
	return accounts[i], nil
}

// recordCTFdAccount records the member that the account has after a change.
func recordCTFdAccount(tx *store.Tx, actor Actor, competition model.Competition, accountID string) error {
	account, err := solvingAccount(tx, competition.ID, accountID)
	if err != nil {
		return err
	}
	data := model.EventData{"account": account.Name, "user": nil}
	if account.Member != nil {
		data["user"] = account.Member.ID
	}
	return record(tx, actor, model.Event{
		TeamID: competition.TeamID, Type: model.EventPlatformAccountChanged, CompetitionID: &competition.ID, Data: data,
	})
}
