package model

type CTFdCredentialKind string

const (
	CTFdToken   CTFdCredentialKind = "token"
	CTFdSession CTFdCredentialKind = "session"
)

// CTFdSource is the CTFd connection of a competition, without its credential.
type CTFdSource struct {
	CompetitionID  string             `json:"-"`
	URL            string             `json:"url"`
	CredentialKind CTFdCredentialKind `json:"credential_kind" enum:"token,session"`
	Account        string             `json:"account" doc:"Name of the CTFd account that the credential belongs to. CTFd records that this account opened every challenge that Reecho reads"`
}

// CTFdOverview is what a competition has of CTFd, with or without a connection.
type CTFdOverview struct {
	Source           *CTFdSource `json:"source" doc:"The connection, or null without one"`
	ServerKeyMissing bool        `json:"server_key_missing" doc:"The server has lost the key that seals credentials, so it accepts none and no sync works until its administrator restores the key and restarts it"`
}

// CTFdSourceInput is what a captain enters to connect a competition.
type CTFdSourceInput struct {
	URL            string
	CredentialKind CTFdCredentialKind
	Credential     string
}
