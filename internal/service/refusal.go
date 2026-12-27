package service

import (
	"errors"

	"github.com/R1c3P0T5/reecho/internal/blob"
	"github.com/R1c3P0T5/reecho/internal/ctftime"
	"github.com/R1c3P0T5/reecho/internal/store"
)

// InternalErrorMessage is what a client reads when RefusalOf does not know the error.
const InternalErrorMessage = "the server failed to handle the request"

type RefusalKind int

const (
	Invalid RefusalKind = iota + 1
	Unauthenticated
	Forbidden
	NotFound
	Conflict
	RateLimited
	Unavailable
	TooLarge
	StorageFull
)

// Refusal tells a client why the service did not do what it asked.
type Refusal struct {
	Kind    RefusalKind
	Code    string
	Message string
}

var refusals = []struct {
	err  error
	kind RefusalKind
	code string
}{
	{ErrUnauthenticated, Unauthenticated, "unauthenticated"},
	{ErrWrongCredentials, Unauthenticated, "wrong_credentials"},
	{ErrPasswordChangeRequired, Forbidden, "password_change_required"},
	{ErrForbidden, Forbidden, "action_not_allowed"},
	{ErrNotFound, NotFound, "not_found"},
	{ErrOwnAccount, Conflict, "own_account"},
	{ErrLastAdministrator, Conflict, "last_administrator"},
	{ErrAccountDisabled, Forbidden, "account_disabled"},
	{ErrUnusableResetLink, NotFound, "unusable_reset_link"},
	{ErrLastCaptain, Conflict, "last_captain"},
	{ErrInvalidInviteLimits, Invalid, "invalid_invite_limits"},
	{ErrUnusableInvite, NotFound, "unusable_invite"},
	{ErrAlreadyMember, Conflict, "already_member"},
	{ErrNameTaken, Conflict, "name_taken"},
	{ErrLoggedIn, Conflict, "already_logged_in"},
	{ErrTooManyStreams, RateLimited, "too_many_streams"},
	{ErrInvalidName, Invalid, "invalid_name"},
	{ErrInvalidSpecialties, Invalid, "invalid_specialties"},
	{ErrInvalidHandle, Invalid, "invalid_handle"},
	{ErrHandleTaken, Conflict, "handle_taken"},
	{ErrInvalidTitle, Invalid, "invalid_title"},
	{ErrInvalidChallengeName, Invalid, "invalid_challenge_name"},
	{ErrInvalidCategory, Invalid, "invalid_category"},
	{ErrInvalidAuthor, Invalid, "invalid_author"},
	{ErrInvalidConnection, Invalid, "invalid_connection"},
	{ErrInvalidDescription, Invalid, "invalid_description"},
	{ErrInvalidPoints, Invalid, "invalid_points"},
	{ErrVersionConflict, Conflict, "version_conflict"},
	{ErrManagedByCTFd, Conflict, "managed_by_platform"},
	{ErrDeleteManagedByCTFd, Conflict, "managed_challenge_not_deletable"},
	{ErrInvalidStateNote, Invalid, "invalid_state_note"},
	{ErrStateNoteRequired, Invalid, "state_note_required"},
	{ErrStateChanged, Conflict, "state_changed"},
	{ErrOthersWorking, Conflict, "others_working"},
	{ErrInvalidClaimNote, Invalid, "invalid_claim_note"},
	{ErrInvalidTeamClaimMinutes, Invalid, "invalid_team_claim_minutes"},
	{ErrInvalidClaimMinutes, Invalid, "invalid_claim_minutes"},
	{ErrInvalidClaimResult, Invalid, "invalid_claim_result"},
	{ErrClaimEnded, Conflict, "claim_ended"},
	{ErrChallengeFinished, Conflict, "challenge_finished"},
	{ErrInvalidFindingTitle, Invalid, "invalid_finding_title"},
	{ErrInvalidFindingBody, Invalid, "invalid_finding_body"},
	{ErrTooManyFindings, Conflict, "too_many_findings"},
	{ErrInvalidBasedOn, Invalid, "invalid_based_on"},
	{ErrFindingNotOpen, Conflict, "finding_not_open"},
	{ErrInvalidVerdict, Invalid, "invalid_verdict"},
	{ErrCloseReasonRequired, Invalid, "invalid_verdict"},
	{ErrInvalidDuplicate, Invalid, "invalid_duplicate"},
	{ErrVerdictNoteRequired, Invalid, "verdict_note_required"},
	{ErrInvalidVerdictNote, Invalid, "invalid_verdict_note"},
	{ErrUndoNotAllowed, Conflict, "undo_not_allowed"},
	{ErrInvalidComment, Invalid, "invalid_comment"},
	{ErrTooManyComments, Conflict, "too_many_comments"},
	{ErrInvalidWriteup, Invalid, "invalid_writeup"},
	{ErrChallengeUnsolved, Conflict, "challenge_unsolved"},
	{ErrWriteupAuthorAssigned, Conflict, "writeup_author_assigned"},
	{ErrWriteupMissing, Conflict, "writeup_missing"},
	{ErrTooManyMentions, Invalid, "too_many_mentions"},
	{ErrInvalidAnnouncement, Invalid, "invalid_announcement"},
	{ErrInvalidAnnouncementTitle, Invalid, "invalid_announcement_title"},
	{ErrAnnouncementLimitReached, Conflict, "announcement_limit_reached"},
	{ErrAnnouncementManagedByCTFd, Conflict, "announcement_managed_by_platform"},
	{ErrChallengeNotFound, Invalid, "challenge_not_found"},
	{ErrFindingNotFound, Invalid, "finding_not_found"},
	{ErrAPITokenLimitReached, Conflict, "token_limit_reached"},
	{ErrInvalidFlag, Invalid, "invalid_flag"},
	{ErrFlagLimitReached, Conflict, "flag_limit_reached"},
	{ErrInvalidFlagStatus, Invalid, "invalid_flag_status"},
	{ErrInvalidFlagNote, Invalid, "invalid_flag_note"},
	{ErrFlagChanged, Conflict, "flag_changed"},
	{ErrInvalidAPITokenExpiry, Invalid, "invalid_token_expiry"},
	{ErrCompetitionNotFound, Invalid, "competition_not_found"},
	{ErrIdempotencyKeyReused, Conflict, "idempotency_key_reused"},
	{ErrInvalidTimes, Invalid, "invalid_times"},
	{ErrInvalidCTFtimeEvent, Invalid, "invalid_ctftime_event"},
	{ctftime.ErrNotFound, NotFound, "ctftime_event_not_found"},
	{ctftime.ErrNoLogo, Invalid, "ctftime_logo_unavailable"},
	{ctftime.ErrUnreadable, Unavailable, "ctftime_unreadable"},
	{ctftime.ErrUnreachable, Unavailable, "ctftime_unreachable"},
	{ErrInvalidFormat, Invalid, "invalid_format"},
	{ErrInvalidWebsite, Invalid, "invalid_website"},
	{ErrInvalidBio, Invalid, "invalid_bio"},
	{ErrInvalidProfileLinks, Invalid, "invalid_profile_links"},
	{ErrInvalidDiscordName, Invalid, "invalid_discord_name"},
	{ErrInvalidPicture, Invalid, "invalid_picture"},
	{ErrInvalidCTFtimeURL, Invalid, "invalid_ctftime_url"},
	{ErrInvalidWeight, Invalid, "invalid_weight"},
	{ErrInvalidFlagFormat, Invalid, "invalid_flag_format"},
	{ErrInvalidTeamSize, Invalid, "invalid_team_size"},
	{ErrInvalidLinks, Invalid, "invalid_links"},
	{ErrInvalidLogo, Invalid, "invalid_logo"},
	{ErrLogoTooLarge, TooLarge, "logo_too_large"},
	{ErrPictureTooLarge, TooLarge, "picture_too_large"},
	{ErrWrongPassword, Forbidden, "wrong_password"},
	{ErrInvalidPassword, Invalid, "invalid_password"},
	{ErrPasswordReused, Invalid, "password_reused"},
	{ErrTooManyUploads, RateLimited, "too_many_uploads"},
	{ErrArchiveRunning, RateLimited, "archive_download_running"},
	{ErrFileTooLarge, TooLarge, "file_too_large"},
	{ErrQuotaExceeded, Conflict, "quota_exceeded"},
	{blob.ErrLowSpace, StorageFull, "disk_space_low"},
	{store.ErrDiskFull, StorageFull, "disk_full"},
	{ErrInvalidAttachmentName, Invalid, "invalid_attachment_name"},
	{ErrInvalidAttachmentSource, Invalid, "invalid_attachment_source"},
	{ErrTooManyAttachmentVersions, Conflict, "too_many_attachment_versions"},
	{ErrDeleteOrganizerFile, Conflict, "organizer_file_not_deletable"},
	{ErrFileNamedByWriteup, Conflict, "file_named_by_writeup"},
	{ErrFileNameTaken, Conflict, "file_name_taken"},
	{ErrUnusableTransferCode, NotFound, "unusable_transfer_code"},
	{ErrTooManyTransferCodes, RateLimited, "too_many_transfer_codes"},
	{ErrBusy, Unavailable, "busy"},
	{ErrInvalidCTFdURL, Invalid, "invalid_platform_url"},
	{ErrInvalidCTFdCredential, Invalid, "invalid_platform_credential"},
	{ErrInvalidSyncInterval, Invalid, "invalid_sync_interval"},
	{ErrCTFdSourceNotFound, NotFound, "platform_connection_not_found"},
	{ErrCTFdSourceChanged, Conflict, "platform_connection_changed"},
	{ErrCTFdSyncRunning, Conflict, "platform_sync_running"},
	{ErrTooManyCTFdSyncs, RateLimited, "too_many_platform_syncs"},
	{ErrServerKeyMissing, Unavailable, "server_key_missing"},
	{ErrAlreadyManagedByCTFd, Conflict, "already_managed_by_platform"},
	{ErrCTFdDuplicateInUse, Conflict, "platform_duplicate_in_use"},
	{ErrCTFdChallengeNotFound, Invalid, "platform_challenge_not_found"},
	{ErrStopping, Unavailable, "server_stopping"},
}

// RefusalOf returns false for a failure of the server, whose text can hold private data.
func RefusalOf(err error) (Refusal, bool) {
	for _, known := range refusals {
		if errors.Is(err, known.err) {
			return Refusal{known.kind, known.code, known.err.Error()}, true
		}
	}
	return Refusal{}, false
}
