package store

import "github.com/R1c3P0T5/reecho/internal/model"

// ReplaceCTFdSource forgets the state of the connection that the competition had.
func (t *Tx) ReplaceCTFdSource(source model.CTFdSource, sealedCredential []byte) error {
	if err := t.DeleteCTFdSource(source.CompetitionID); err != nil {
		return err
	}
	return t.exec(`INSERT INTO ctfd_sources (competition_id, url, credential_kind, sealed_credential, account)
		VALUES (?, ?, ?, ?, ?)`, source.CompetitionID, source.URL, source.CredentialKind, sealedCredential, source.Account)
}

func (t *Tx) DeleteCTFdSource(competitionID string) error {
	return t.exec("DELETE FROM ctfd_sources WHERE competition_id = ?", competitionID)
}

func (t *Tx) CTFdSource(competitionID string) (source model.CTFdSource, err error) {
	err = t.row("SELECT competition_id, url, credential_kind, account FROM ctfd_sources WHERE competition_id = ?",
		competitionID).Scan(&source.CompetitionID, &source.URL, &source.CredentialKind, &source.Account)
	return source, err
}

func (t *Tx) CountCTFdSources() (count int, err error) {
	err = t.row("SELECT count(*) FROM ctfd_sources").Scan(&count)
	return count, err
}
