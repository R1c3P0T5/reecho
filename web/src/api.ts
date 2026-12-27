import {
  rememberCompetition,
  rememberCompetitionsOf,
} from "@/known-competitions"
import { rememberPictures } from "@/pictures"
import { adjustClock } from "@/server-clock"
import type { Specialty } from "@/specialties"

// Exceeds the server's 8-second wait before it answers busy.
const requestTimeoutMs = 20_000

// Exceeds the 2 minutes that the server gives a sync.
const syncTimeoutMs = 130_000

export const minPasswordLength = 8
export const maxApiTokensOfMember = 20
export const maxInviteUses = 100
export const maxPoints = 1_000_000
export const maxDescriptionBytes = 64 * 1024
export const maxFindingBodyBytes = 64 * 1024
export const maxAnnouncementBytes = 16 * 1024
export const maxAnnouncementTitleLength = 200
export const maxCommentBytes = 16 * 1024
export const maxSyncMinutes = 60
export const maxAttachmentBytes = 100 * 1024 * 1024
export const maxTeamAttachmentBytes = 10 * 1024 ** 3
export const maxAttachmentVersions = 500
export const maxUploadsOfUser = 8
export const maxAttachmentNameLength = 255

/** Errors that tell that the user or a role known here is out of date. */
const sessionErrorCodes = [
  "unauthenticated",
  "password_change_required",
  "already_logged_in",
  "action_not_allowed",
  "not_found",
] as const
export type SessionErrorCode = (typeof sessionErrorCodes)[number]

export type Role = "captain" | "member"

/** A team as one of its members sees it. */
export type Membership = {
  id: string
  handle: string
  name: string
  role: Role
}

export type UserIdentity = { id: string; name: string }

/** What a user says about themselves, the same in every team. */
export type Profile = {
  /** http or https URLs, as the user typed them. */
  links: string[]
  /** A Discord user name without the @, empty when not given. */
  discord: string
  specialties: Specialty[]
  /** One line of plain text, empty when not given. */
  bio: string
}

/** The hash of a profile picture, which names it in its address, or null without one. */
type Picture = string | null

export type Member = UserIdentity &
  Profile & {
    picture: Picture
    role: Role
    /** Null for the creator of the team. */
    invited_by: UserIdentity | null
  }

export type TeamDetails = { handle: string; name: string }

export type DeletedItem = {
  id: string
  handle: string
  name: string
  deleted_by: UserIdentity
  deleted_at: string
  purged_at: string
}

export type Team = TeamDetails & {
  id: string
  members: Member[]
  /** How long work on a challenge lasts without an update. */
  claim_minutes: number
}

export type InviteDetails = {
  /** Empty when the captain gave none. */
  name: string
  expires_at: string
  uses: number
}

export type Invite = {
  id: string
  name: string
  expires_at: string
  uses_left: number
  created_by: UserIdentity
}

/** The only answer that holds the token. */
export type CreatedInvite = Invite & { token: string }

/** What an invite tells before it is accepted. */
export type InviteOffer = { team_name: string; expires_at: string }

export type User = Profile & {
  picture: Picture
  id: string
  name: string
  is_admin: boolean
  password_change_required: boolean
  teams: Membership[]
}

export type CompetitionDetails = {
  handle: string
  name: string
  starts_at: string | null
  ends_at: string | null
}

export type CompetitionFormat = "" | "jeopardy" | "attack_defense" | "other"
export type CompetitionLink = { label: string; url: string }

/** Everything about a competition that members can edit. Empty text and null stand for unknown. */
export type CompetitionInformation = CompetitionDetails & {
  format: CompetitionFormat
  website: string
  ctftime_url: string
  weight: number | null
  flag_format: string
  team_size: number | null
  links: CompetitionLink[]
  description: string
}

/** What a competition can take over from a CTFtime event. Empty text and null stand for unknown. */
export type CTFtimeValues = Pick<
  CompetitionInformation,
  | "name"
  | "starts_at"
  | "ends_at"
  | "format"
  | "website"
  | "ctftime_url"
  | "weight"
  | "description"
>

export type CTFtimeEvent = CTFtimeValues & {
  number: number
  has_logo: boolean
}

/** What helps to choose an event. */
export type ListedCTFtimeEvent = Pick<
  CompetitionInformation,
  "name" | "format" | "weight"
> & {
  number: number
  starts_at: string
  ends_at: string
  onsite: boolean
  has_logo: boolean
  /** Empty while unknown. */
  location: string
  organizers: string[]
  teams: number | null
  /** The competition of the team that links to the event. */
  competition?: { id: string; handle: string }
}

/** Solved and total count challenges. */
export type Competition = CompetitionDetails & {
  id: string
  team: string
  solved: number
  total: number
  version: number
  format: CompetitionFormat
  /** The CTFtime weight. */
  weight: number | null
  /** The SHA-256 of the logo, which is part of its address. */
  logo: string | null
}

/** A competition in the list of those of a team, with its challenges counted as the board shows them. */
export type ListedCompetition = Competition & {
  states: Record<ChallengeState, number>
  /** Without closed challenges. */
  points: { solved: number; total: number }
  /** Neither solved nor closed, and in review or with an unsubmitted flag. */
  to_review: number
  writeups_incomplete: number
}

/** The lists leave out what only the page of the competition shows. */
export type FullCompetition = Competition & CompetitionInformation

/** One login of the user. */
export type LoginSession = {
  id: string
  /** The one of this browser. */
  current: boolean
  /** Empty when the server did not recognize it. */
  browser: string
  system: string
  /** Of the client at login, null when unknown. */
  address: string | null
  created_at: string
  /** Null when unknown. */
  last_used_at: string | null
}

/** Something that happened to an account. */
export type SystemEvent = {
  id: number
  /** A newer server can send types that are unknown here. */
  type: string
  /** Null for a command on the server and for a failed login without a session. */
  actor: UserIdentity | null
  /** Null for a login with an unknown name. */
  subject: UserIdentity | null
  invited_by: UserIdentity | null
  /** What the type needs besides the accounts. */
  data: {
    from?: string
    to?: string
    name?: string
    handle?: string
    members?: number
    competitions?: number
  }
  /** Null when unknown or cleared. */
  address: string | null
  at: string
}

/** Changes something without a user. */
type SystemActor = { user?: undefined; client?: null; system: "sync" }

/** Something that happened in a team. */
export type TeamEvent = {
  seq: number
  /** A newer server can send types that are unknown here. */
  type: string
  competition: string | null
  challenge: string | null
  actor: { user: UserIdentity; system?: undefined } | SystemActor
  data: {
    /** IDs of users. */
    user?: string
    invited_by?: string
    name?: string
    invite_name?: string
    /** Null before joining and after leaving. */
    from?: Role | null
    to?: Role | null
    change?: string
    /** How many a sync added. */
    count?: number
    /** The software of a connected platform. */
    kind?: "ctfd"
    /** The name of a CTFd account. */
    account?: string
    /** The ID of the owner of a revoked token. */
    owner?: string
    /** A file that was permanently deleted after the time to restore it. */
    expired?: boolean
    /** By field, without values where they can be long. */
    changed?: Record<string, { from?: unknown; to?: unknown }>
  }
  at: string
}

/** Oldest first. */
export type TeamEvents = {
  events: TeamEvent[]
  /** The last event of the team, or of the page when more follow. */
  cursor: number
  more: boolean
}

export const teamEventsPerPage = 200

/** Newest first. */
export type SystemLog = { events: SystemEvent[]; more: boolean }

export const challengeStates = [
  "open",
  "doing",
  "stuck",
  "review",
  "solved",
  "closed",
] as const
export type ChallengeState = (typeof challengeStates)[number]

/** A member, or a client that acts for them. */
export type Actor = {
  user: UserIdentity
  client: { id: string; name: string } | null
}

export type EventActor = (Actor & { system?: undefined }) | SystemActor

/** Says that someone works on a challenge until it expires or ends. */
export type Claim = {
  id: string
  actor: Actor
  /** The number of the finding that the work is about. */
  finding: number | null
  note: string
  /** The time that a renewal gives. */
  minutes: number
  started_at: string
  expires_at: string
  ended_at: string | null
  end_reason: "released" | "expired" | "solved" | "closed" | "left" | null
  /** What the actor reported at the end. */
  result: string
}

/** An active claim in the list of those of a team. */
export type TeamClaim = {
  competition: string
  challenge: { id: string; name: string }
  actor: Actor
  expires_at: string
}

export type ClaimDetails = {
  /** Absent keeps the one of the running claim. */
  note?: string
  /** The number of the finding that it is about. */
  finding?: number
}

export type Challenge = {
  id: string
  name: string
  /** Empty when nobody gave one. */
  category: string
  points: number | null
  connection: string
  state: ChallengeState
  state_since: string
  state_note: string
  /** CTFd owns the name, category, points and text of a challenge that it manages. */
  managed_by: "team" | "platform"
  /** Null for a challenge that the team manages. */
  external_id: string | null
  /** CTFd shows no more than the name until the prerequisites are solved. */
  locked: boolean
  /** Since when CTFd no longer lists the challenge. */
  missing_on_platform_since: string | null
  solved_on_platform: boolean
  /** The page of a challenge has the ended ones too, the board only those that run. */
  claims: Claim[]
  /** Null when no claim has ended. */
  last_claim_ended_at: string | null
  last_change_at: string
}

export type FlagStatus = "unsubmitted" | "accepted" | "rejected"

/** A flag without its text, which only getFlags() tells. */
export type Flag = {
  id: string
  /** The numbers of the findings that it builds on. */
  based_on: number[]
  actor: Actor
  at: string
  status: FlagStatus
  /** The last change of the status, also one back to unsubmitted. */
  judgment: { actor: Actor; at: string; note: string } | null
}

export type FlagDetails = { text: string; based_on: number[] }

export type SavedFlag = Flag & {
  /** Set when the text clearly does not match the flag format of the competition. */
  warning: "flag_format_mismatch" | null
  /** False when the challenge had the text before. */
  isNew: boolean
}

export type FlagJudgmentDetails = {
  /** The status that the user saw, so that the server refuses a judgment after another one. */
  from: FlagStatus
  to: FlagStatus
  note: string
}

export type UnsubmittedFlags = {
  unsubmitted: number
  /** The one that has waited longest, with the time since when it does. */
  oldest_unsubmitted: { actor: Actor; at: string } | null
}

export const findingStatuses = ["open", "confirmed", "closed"] as const
export type FindingStatus = (typeof findingStatuses)[number]

export const closeReasons = ["dead_end", "invalid", "duplicate"] as const
export type CloseReason = (typeof closeReasons)[number]

export type VerdictDetails = {
  status: FindingStatus
  /** Given when the verdict closes the finding. */
  reason?: CloseReason
  duplicate_of?: number
  note: string
}

export type Verdict = {
  /** The version that it gave the finding, which names the verdict. */
  version: number
  status: FindingStatus
  /** Set when the verdict closed the finding. */
  reason: CloseReason | null
  /** The number of the original finding of a duplicate. */
  duplicate_of: number | null
  note: string
  actor: Actor
  at: string
  /** Set when its actor took it back. It then counts for nothing. */
  undone_at: string | null
}

export type Comment = {
  id: string
  text: string
  /** User IDs. Some may have left the team. */
  mentioned: string[]
  actor: Actor
  at: string
}

export type FindingDetails = {
  title: string
  body: string
  /** The numbers of the earlier findings that it builds on. */
  based_on: number[]
}

export type Finding = FindingDetails & {
  number: number
  actor: Actor
  at: string
  status: FindingStatus
  /** Changes with every edit and verdict. */
  version: number
  last_edit: { actor: Actor; at: string } | null
  /** The oldest first. The last one that is not taken back gave the finding its status. */
  verdicts: Verdict[]
  /** The oldest first. */
  comments: Comment[]
  /** The version of the challenge that it was written for. */
  challenge_version: number
  /** The description or files of the challenge have changed since it was written or last confirmed. */
  before_update: boolean
  /** It was confirmed once and is not any more. */
  overturned: boolean
}

export type Hint = {
  id: string
  title: string
  cost: number
  /** Null until the account of the connection unlocks it on CTFd or the CTF ends. */
  content: string | null
}

/** Organizers hand out the files of a challenge, the team makes its own. */
export type AttachmentSource = "challenge" | "team"

export type AttachmentVersion = {
  version: number
  sha256: string
  /** In bytes. */
  size: number
  actor: EventActor
  at: string
  /** The size in pixels of a picture that the server shows. */
  image: { width: number; height: number } | null
}

export type NotStoredReason =
  | "pending"
  | "too_large"
  | "quota_exceeded"
  | "too_many_versions"
  | "address_not_allowed"
  | "download_failed"

export type Attachment = {
  id: string
  source: AttachmentSource
  name: string
  /** The oldest first. Empty while no content of a file on CTFd is stored. */
  versions: AttachmentVersion[]
  /** Null for a file that is not from CTFd. */
  external_path: string | null
  /** Why the content that CTFd has now is not among the versions, or null. */
  not_stored_reason: NotStoredReason | null
  /** Set while the file is deleted and can be restored. It then has no versions. */
  deletion: {
    by: { id: string; name: string }
    at: string
    purged_at: string
    /** The user who uploaded every version, or null. */
    uploader_id: string | null
  } | null
}

export const maxWriteupBytes = 64 * 1024

export type WriteupVersion = { version: number; actor: Actor; at: string }

/** The mark of a member that a writeup is complete. */
export type WriteupCompletion = { user: UserIdentity; at: string }

/** The current version without its text. */
export type WriteupState = WriteupVersion & {
  /** Whether any version was written without a client. */
  edited_by_member: boolean
  /** Null while the writeup is not complete. */
  completed: WriteupCompletion | null
}

/** Newest first. */
export type WriteupVersionPage = { versions: WriteupVersion[]; more: boolean }

export type WriteupDetails = Pick<Writeup, "text">

/** Before the first write, the version is 0, the text is empty, and it has no actor or time. */
export type Writeup = {
  version: number
  text: string
  actor: Actor | null
  at: string | null
  /** Null while not complete, and for an earlier version. */
  completed: WriteupCompletion | null
}

export type ChallengePicture = {
  /** As the text has it. */
  address: string
  sha256: string
  width: number
  height: number
}

export type AnnouncementDetails = {
  /** Can be empty. */
  title: string
  text: string
  /** The IDs of the challenges that it is about. */
  challenges: string[]
}

/** What the organizers told every team. */
export type Announcement = AnnouncementDetails & {
  id: string
  competition: string
  /** Who passed it on. */
  actor: EventActor
  published_at: string
  version: number
  /** Only a sync changes the text of one that the platform manages, and nobody can delete it. */
  managed_by: "team" | "platform"
  /** Its ID on the platform, whose text can hold HTML. Null for the text of a member. */
  external_id: string | null
  /** When a sync found that the organizers have deleted it. */
  withdrawn_at: string | null
  /** The text on the platform is longer. */
  truncated: boolean
}

/** Newest first. */
export type AnnouncementList = { cursor: number; announcements: Announcement[] }

/** A challenge as its own page shows it. */
export type FullChallenge = Challenge & {
  competition: string
  /** Empty when unknown. */
  author: string
  description: string
  hints: Hint[]
  /** Those from the organizers first, each group by name. */
  attachments: Attachment[]
  /** The stored pictures of the description and hints. */
  pictures: ChallengePicture[]
  /** By number. */
  findings: Finding[]
  /** Those on the challenge itself, the oldest first. */
  comments: Comment[]
  /** The oldest first. */
  flags: Flag[]
  /** Those about the challenge, the newest first. */
  announcements: Announcement[]
  /** Its version without the text, or null before the first write. */
  writeup: WriteupState | null
  /** Changes with every field that an edit can change, except the points. */
  version: number
  /** The last version that changed the description or files, 1 when none did. */
  content_version: number
  /** Null when none did. */
  content_updated_at: string | null
}

/** Who changed which fields of a challenge. */
export type ChallengeVersion = {
  version: number
  /** Names of fields, and `file:` with the name of a file. Empty for the first version. */
  changed: string[]
  actor: EventActor
  at: string
}

/** The newest first. */
export type ChallengeVersionPage = {
  versions: ChallengeVersion[]
  /** Whether there are older ones. */
  more: boolean
}

/** A file from the organizers as a version of a challenge had it. */
export type RevisionFile = {
  attachment: string
  name: string
  /** The version of the attachment. Null when its content was not stored. */
  version: number | null
  sha256: string | null
  /** In bytes. */
  size: number | null
}

/** A version of a challenge with its content. */
export type ChallengeRevision = ChallengeVersion & {
  name: string
  category: string
  author: string
  description: string
  connection: string
  hints: Hint[]
  /** By name. */
  files: RevisionFile[]
}

export type ChallengeDetails = {
  name: string
  category: string
  author: string
  points: number | null
  connection: string
  description: string
}

/** A challenge as the board shows it. */
/** Whose claim ended last. */
export type LastWorker = { actor: Actor; ended_at: string }

/** Has no ID when it is not a member of the team. */
export type Solver = { id?: string; name: string }

export type BoardChallenge = Challenge & {
  /** Null while a claim is active or when there never was one. */
  last_worker: LastWorker | null
  /** How many there are of each status. */
  findings: Record<FindingStatus, number>
  last_finding: Pick<Finding, "number" | "title"> | null
  flags: UnsubmittedFlags
  writeup: WriteupState | null
  /** Null for nobody, and before the challenge is solved. */
  writeup_author: WriteupAuthor | null
  /** Null before the challenge is solved and when nobody is known. */
  solver: Solver | null
  /** Null also when a sync found the challenge solved and CTFd gave no time. */
  solved_at: string | null
  /** IDs of members whose last claim here, own or of a client, expired. */
  expired_claimants: string[]
}

/** Who writes the writeup of a solved challenge. It does not limit who can. */
export type WriteupAuthor = {
  id: string
  name: string
  /** Whether a member named them, instead of the default, who solved the challenge. */
  is_named: boolean
}

export type BoardCompetition = Omit<
  Competition,
  "solved" | "total" | "version" | "logo"
> &
  Pick<CompetitionInformation, "flag_format"> & {
    platform_sync_failing?: boolean
  }

export type Board = {
  /** The last event that the answer covers. */
  cursor: number
  competition: BoardCompetition
  challenges: BoardChallenge[]
}

type Change<Value> = { from: Value; to: Value }

/** The events of a challenge that the page knows. A newer server can send others. */
export type ChallengeEvent = {
  seq: number
  actor: EventActor
  at: string
} & (
  | { type: "challenge_added"; data: { name: string } }
  | {
      type: "challenge_updated"
      data: {
        changed: {
          name?: Change<string>
          category?: Change<string>
          author?: Change<string>
          connection?: Change<string>
          points?: Change<number | null>
          /** Those without values tell only that they changed. */
          description?: object
          hints?: object
          files?: object
          pictures?: object
          locked?: Change<boolean>
          missing_on_platform?: Change<boolean>
        }
      }
    }
  | {
      type: "challenge_moved"
      data: Change<ChallengeState> & { note: string; mentioned?: string[] }
    }
  | {
      type: "challenge_linked" | "challenge_unlinked"
      data: { external_id: string }
    }
  | { type: "hints_unlocked"; data: { hints: string[] } }
  | { type: "assigned" | "unassigned"; data: { user: string } }
  | {
      type: "claimed" | "claim_renewed" | "claim_released" | "claim_expired"
      data: { claim: string }
    }
  | {
      type: "finding_added" | "finding_edited" | "verdict_undone"
      data: { finding: number }
    }
  | {
      type: "finding_judged"
      data: Change<FindingStatus> & { finding: number; reason?: CloseReason }
    }
  | {
      type: "commented"
      data: { comment: string; finding?: number; mentioned?: string[] }
    }
  | { type: "flag_added"; data: { flag: string } }
  | { type: "writeup_updated" | "writeup_completed"; data: { version: number } }
  | { type: "writeup_reopened"; data: Record<string, never> }
  /** The user is null for a return to the default. */
  | { type: "writeup_author_changed"; data: { user: string | null } }
  | {
      type: "announcement_added" | "announcement_deleted"
      data: { announcement: string; headline: string }
    }
  | {
      type: "announcement_edited"
      data: {
        announcement: string
        headline: string
        change: "text" | "linked" | "unlinked" | "withdrawn" | "restored"
      }
    }
  | { type: "flag_judged"; data: Change<FlagStatus> & { flag: string } }
  | {
      type: "attachment_added"
      data: { attachment: string; name: string; version: number }
    }
  | { type: "attachment_restored"; data: { attachment: string; name: string } }
  | {
      type: "attachment_purged"
      /** Expired is a deletion by the server, after the time to restore. */
      data: { attachment: string; name: string; expired: boolean }
    }
  | {
      type: "attachment_deleted"
      data: {
        attachment: string
        name: string
        size: number
        versions: number
      }
    }
)

/** Tells a user about one event. */
export type UserNotification = {
  /** Grows with each notification of the user, whatever the team. */
  number: number
  read: boolean
  team: { id: string; handle: string; name: string }
  /** Null when the competition is deleted. */
  competition: { id: string; handle: string; name: string } | null
  /** Null when the event is about several challenges. */
  challenge: { id: string; name: string; deleted: boolean } | null
  /** The start of the comment or state note that mentions the user, in one line. Untrusted text, which can hold a flag. */
  excerpt: string | null
  /** The reason of a move or a verdict. Untrusted text. */
  note: string | null
  event:
    | ChallengeEvent
    | {
        seq: number
        actor: EventActor
        at: string
        type: "challenges_imported" | "announcements_imported"
        data: { count: number }
      }
}

/** The newest first. */
export type NotificationPage = {
  /** Of every page and every team. */
  unread: number
  notifications: UserNotification[]
  more: boolean
}

/** The newest event first. */
export type EventPage = { events: ChallengeEvent[]; more: boolean }

export type ApiTokenDetails = {
  name: string
  read_only: boolean
  /** The only competition that the token reaches. */
  competition?: string
  /** Unset for a token that does not expire. */
  expires_at?: string
}

export type ApiToken = {
  id: string
  owner: UserIdentity
  name: string
  read_only: boolean
  competition: string | null
  created_at: string
  expires_at: string | null
  last_used_at: string | null
}

export type CreatedApiToken = ApiToken & { token: string }
export type CTFdCredentialKind = "token" | "session"

export type CTFdFailureReason =
  | "credential_rejected"
  | "forbidden"
  | "redirected"
  | "rate_limited"
  | "server_error"
  | "unexpected_response"
  | "too_large"
  | "unreachable"
  | "address_not_allowed"
  | "key_unavailable"
  | "internal_error"

export type AnnouncementsFailureReason =
  | Exclude<CTFdFailureReason, "key_unavailable" | "internal_error">
  | "not_offered"
  | "limit_reached"

/** What a captain enters to connect a competition to its CTFd. */
export type CTFdSourceInput = {
  url: string
  credential_kind: CTFdCredentialKind
  credential: string
  interval_minutes: number
}

/** The connection as the server shows it, without the credential. */
export type CTFdSource = Omit<CTFdSourceInput, "credential"> & {
  /** The software of the platform. */
  kind: "ctfd"
  /** The name of the account on CTFd. */
  account: string
  /** Counts the challenges that CTFd shows as opened by the account. */
  opened_challenges: number
  last_success_at: string | null
  /** Null after a sync that succeeded. */
  last_failure: { at: string; reason: CTFdFailureReason } | null
  /** Why the last sync could not add the announcements, although it succeeded. */
  announcements_failure: AnnouncementsFailureReason | null
  /** Null after CTFd rejected the credential. */
  next_sync_at: string | null
}

/** What a competition has of CTFd, with or without a connection. */
export type CTFdOverview = {
  connection: CTFdSource | null
  /** The server can neither store a credential nor sync. */
  server_key_missing: boolean
  name_conflicts: NameConflict[]
  /** Those that solved something, by name. */
  accounts: CTFdAccount[]
}

/** A user on CTFd. */
export type CTFdAccount = {
  id: string
  name: string
  solves: number
  /** Null while the account belongs to nobody. */
  member: { id: string; name: string } | null
  /** A captain has chosen the member, which no match by name replaces. */
  is_chosen: boolean
}

/** A challenge of the team that has the name of challenges from CTFd. */
export type NameConflict = {
  challenge: string
  name: string
  /** Never empty. */
  external_ids: string[]
}

/** Counts challenges, and announcements apart from them. */
export type CTFdSyncResult = {
  added: number
  linked: number
  updated: number
  missing: number
  skipped: number
  announcements: { added: number; updated: number; withdrawn: number }
}

/** A claim that runs or has ended. */
export type ClaimRecord = {
  id: string
  /** The ID of the challenge. */
  challenge: string
  /** The ID of the user, who is one of the actors. */
  user: string
  /** The ID of the client, null when the user claimed. */
  client: string | null
  note: string
  minutes: number
  started_at: string
  expires_at: string
  ended_at: string | null
  end_reason: "released" | "expired" | "solved" | "closed" | "left" | null
  result: string
}

export type ClaimActor = {
  actor: Actor
  last_event_at: string | null
}

export type ClaimHistory = {
  cursor: number
  claims: ClaimRecord[]
  /** The members of the team and their clients, and former ones with a claim in the list. */
  actors: ClaimActor[]
}

export type ChallengeChange = {
  /** The ID of the challenge. */
  id: string
  /** Null for a challenge that is new since then. */
  from_state: ChallengeState | null
  /** The number of events of each type. */
  counts: Record<string, number>
  last_event: { actor: Actor; at: string }
}

export type Changes = {
  since: { seq: number; at: string | null }
  /** The latest change first. */
  challenges: ChallengeChange[]
}

export class RequestError extends Error {
  /** Unset when no answer arrived. */
  readonly status?: number
  /** Unset when the answer is not from Reecho. */
  readonly code?: string

  constructor(status?: number, code?: string) {
    super(code ?? `HTTP ${status ?? "request failed"}`)
    this.status = status
    this.code = code
  }
}

const isSourceNotFound = (error: unknown) =>
  error instanceof RequestError &&
  error.code === "platform_connection_not_found"

export const isGone = (error: unknown) =>
  error instanceof RequestError && error.code === "not_found"

/** Tells that the object is no longer as the page shows it. */
export const isOutdated = (error: unknown) =>
  error instanceof RequestError &&
  [
    "not_found",
    "state_changed",
    "others_working",
    "version_conflict",
    "challenge_finished",
    "claim_ended",
    "invalid_team_claim_minutes",
    "finding_not_open",
    "flag_changed",
    "writeup_author_assigned",
    "undo_not_allowed",
  ].includes(error.code ?? "")

let sessionErrorListener = (_code: SessionErrorCode) => {}

export function onSessionError(listener: typeof sessionErrorListener) {
  sessionErrorListener = listener
}

async function request(
  method: string,
  path: string,
  body?: unknown,
  timeoutMs = requestTimeoutMs
) {
  const requestedAt = Date.now()
  const isForm = body instanceof FormData
  let response: Response
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers:
        body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch {
    throw new RequestError()
  }
  adjustClock(response, requestedAt)
  if (response.ok) return response
  // A proxy answers errors in its own format.
  const answer = await response.json().catch(() => undefined)
  throw refusal(path, response.status, answer)
}

/** Gives the error of a response that is not OK, and tells the listener when the session or a role is out of date. */
export function refusal(path: string, status: number, answer: unknown) {
  const code = (answer as { error?: { code?: SessionErrorCode } } | undefined)
    ?.error?.code
  // The listener answers with a request for /me, which must not call it again.
  if (code && path !== "/me" && sessionErrorCodes.includes(code))
    sessionErrorListener(code)
  return new RequestError(status, code)
}

async function requestJson<T>(
  method: string,
  path: string,
  body?: unknown,
  timeoutMs?: number
) {
  return readJson<T>(await request(method, path, body, timeoutMs))
}

async function readJson<T>(response: Response) {
  try {
    return (await response.json()) as T
  } catch {
    throw new RequestError(response.status)
  }
}

/** Counts an object that is gone already as deleted. */
async function requestDeletion(path: string) {
  try {
    await request("DELETE", path)
  } catch (error) {
    if (!isGone(error)) throw error
  }
}

export const notificationFilters = ["unread", "mentions"] as const
export type NotificationFilter = (typeof notificationFilters)[number]

/** Gives the newest notifications, or those before the number `before`. */
export function getNotifications({
  filter,
  before,
  limit,
}: {
  filter?: NotificationFilter
  before?: number
  limit?: number
} = {}) {
  const query = new URLSearchParams()
  if (filter) query.set("filter", filter)
  if (before) query.set("before", String(before))
  if (limit) query.set("limit", String(limit))
  return requestJson<NotificationPage>("GET", `/me/notifications?${query}`)
}

/** As `getNotifications`, for useLoaded(), which passes an argument. */
export const getNewestNotifications = () => getNotifications()

export const readNotification = (number: number) =>
  requestJson<{ unread: number }>("PUT", `/me/notifications/${number}/read`)

/** Marks all up to the number as read, of one challenge when it is given. */
export const readNotificationsUpTo = (number: number, challenge?: string) =>
  requestJson<{ unread: number }>("PUT", "/me/notifications/read", {
    up_to: number,
    challenge,
  })

export const systemLogFilters = [
  "all",
  "failed_logins",
  "account_changes",
  "team_changes",
] as const
export type SystemLogFilter = (typeof systemLogFilters)[number]

/** Gives the newest events, or those before the event with the ID `before`. */
export function getSystemLog(filter: SystemLogFilter, before?: number) {
  const query = new URLSearchParams()
  if (filter !== "all") query.set("filter", filter)
  if (before) query.set("before", String(before))
  return requestJson<SystemLog>(
    "GET",
    query.size > 0 ? `/system/log?${query}` : "/system/log"
  )
}

export type ProblemType =
  | "low_space"
  | "unusable_key"
  | "failing_sync"
  | "stopped_job"
  | "no_recent_backup"
  | "single_administrator"
  | "insecure_cookie"

export type Problem = {
  type: ProblemType
  team?: string
  reason?: CTFdFailureReason
  days?: number
  full?: boolean
  count?: number
}

export type BackgroundJob = {
  name: string
  last_run_at: string | null
  stopped: boolean
}

export type LogLine = {
  at: string
  failed: boolean
  tag: string
  message: string
  count: number
}

export type SystemStatus = {
  problems: Problem[]
  version: string
  started_at: string
  flags: { name: string; value: string }[]
  disk: { free: number; total: number; reserved: number } | null
  database_bytes: number | null
  file_bytes: number | null
  last_backup_at: string | null
  jobs: BackgroundJob[]
  log: LogLine[]
}

export const getSystemStatus = () =>
  requestJson<SystemStatus>("GET", "/system/status")

/** Every answer that names a user with their picture keeps it for their avatars. */
async function withPicture(answer: Promise<User>) {
  const user = await answer
  rememberPictures([user])
  return user
}

async function withPictures(answer: Promise<Team>) {
  const team = await answer
  rememberPictures(team.members)
  return team
}

export const getMe = () => withPicture(requestJson<User>("GET", "/me"))

/**
 * Fails when the browser has dropped the session cookie of the answer before,
 * as it does over plain HTTP with a Secure cookie.
 */
async function withKeptSession(user: User) {
  try {
    await getMe()
  } catch (error) {
    if ((error as RequestError).status === 401) {
      throw new RequestError(401, "session_not_kept")
    }
  }
  return user
}

export const logIn = async (name: string, password: string) =>
  withKeptSession(
    await requestJson<User>("POST", "/session", { name, password })
  )

export const logOut = () => request("DELETE", "/session")

/** The current one comes first. */
export const getSessions = () =>
  requestJson<LoginSession[]>("GET", "/me/sessions")

export const endSession = (id: string) => requestDeletion(`/me/sessions/${id}`)

export const endOtherSessions = () => request("DELETE", "/me/sessions")

/** The password is the current one. */
export const renameUser = (name: string, password: string) =>
  requestJson<User>("PUT", "/me/name", { name, current_password: password })

export const maxBioCharacters = 160
export const maxPictureBytes = 2 * 1024 * 1024

export const pictureAddress = (userId: string, picture: string) =>
  `/api/v1/users/${userId}/pictures/${picture}/image`

export function setPicture(file: File) {
  const form = new FormData()
  form.set("file", file)
  return withPicture(
    requestJson<User>("PUT", "/me/picture", form, uploadTimeoutMs)
  )
}

export const removePicture = () => requestDeletion("/me/picture")

export const changeProfile = (profile: Profile) =>
  withPicture(requestJson<User>("PUT", "/me/profile", profile))

export const changePassword = (current: string, next: string) =>
  request("PUT", "/me/password", {
    current_password: current,
    new_password: next,
  })

export const createTeam = (details: TeamDetails) =>
  withPictures(requestJson<Team>("POST", "/teams", details))

export const getTeam = (id: string) =>
  withPictures(requestJson<Team>("GET", `/teams/${id}`))

export const updateTeam = (
  id: string,
  changes: Partial<TeamDetails & Pick<Team, "claim_minutes">>
) => requestJson<Team>("PATCH", `/teams/${id}`, changes)

export const deleteTeam = (id: string) => requestDeletion(`/teams/${id}`)

export const getDeletedTeams = async () =>
  (await requestJson<{ teams: DeletedItem[] }>("GET", "/teams/deleted"))
    .teams ?? []

export const restoreTeam = (id: string) =>
  requestJson<Team>("POST", `/teams/${id}/restore`)

export const changeRole = (teamId: string, userId: string, role: Role) =>
  requestJson<Team>("PATCH", `/teams/${teamId}/members/${userId}`, { role })

export const removeMember = (teamId: string, userId: string) =>
  requestDeletion(`/teams/${teamId}/members/${userId}`)

/** Gives the events after the event `since`. */
export const getTeamEvents = (id: string, since: number) =>
  requestJson<TeamEvents>(
    "GET",
    `/teams/${id}/events?since=${since}&limit=${teamEventsPerPage}`
  )

export async function getCompetitions(teamId: string) {
  const competitions = await requestJson<ListedCompetition[]>(
    "GET",
    `/teams/${teamId}/competitions`
  )
  rememberCompetitionsOf(teamId, competitions)
  return competitions
}

/** Those that expire first come first. */
export const getTeamClaims = (teamId: string) =>
  requestJson<TeamClaim[]>("GET", `/teams/${teamId}/claims`)

export type MemberWork = {
  id: string
  name: string
  category: string
}

export type MemberSolve = MemberWork & { points: number | null }

export type WriteupProgressState = "not_written" | "in_progress" | "complete"

export type MemberWriteup = {
  challenge: string
  /** Of the challenge. */
  name: string
  state: WriteupProgressState
}

export type MemberCompetition = {
  id: string
  name: string
  solved: MemberSolve[]
  writeups: MemberWriteup[]
  /** Claimed by the member or a client, and not solved by the member. */
  worked_on: MemberWork[]
}

/** `member` is the part of the path after the teams: `team/members/user`. */
export const getMemberHistory = (member: string) =>
  requestJson<{ competitions: MemberCompetition[] }>(
    "GET",
    `/teams/${member}/history`
  )

export const getCompetition = (id: string) =>
  requestJson<FullCompetition>("GET", `/competitions/${id}`)

/** Takes the address of an event page, or its number. The server asks CTFtime each time. */
export const getCTFtimeEvent = (entered: string) =>
  requestJson<CTFtimeEvent>(
    "GET",
    `/ctftime-event?${new URLSearchParams({ event: entered })}`
  )

/** The events that are running or start soon, by start. */
export const getCTFtimeEvents = (teamId: string) =>
  requestJson<ListedCTFtimeEvent[]>("GET", `/teams/${teamId}/ctftime-events`)

export const ctftimeLogoAddress = (teamId: string, number: number) =>
  `/api/v1/teams/${teamId}/ctftime-events/${number}/logo`

/** The SHA-256 of the logo of an event, or null where the server has none to show. */
export async function getCTFtimeLogoHash(teamId: string, number: number) {
  // Not request(): the browser keeps the picture for the image that follows.
  const response = await fetch(ctftimeLogoAddress(teamId, number), {
    signal: AbortSignal.timeout(requestTimeoutMs),
  }).catch(() => undefined)
  if (!response?.ok) return null
  return response.headers.get("etag")?.split('"')[1] ?? null
}

export const createCompetition = (
  teamId: string,
  details: CompetitionDetails & Partial<CompetitionInformation>
) => requestJson<Competition>("POST", `/teams/${teamId}/competitions`, details)

export const updateCompetition = (
  id: string,
  edit: Pick<CompetitionDetails, "name" | "starts_at" | "ends_at"> &
    Partial<CompetitionInformation> & { version: number }
) => requestJson<FullCompetition>("PATCH", `/competitions/${id}`, edit)

/** Longer than other requests, for a slow connection. */
const uploadTimeoutMs = 120_000

export const maxLogoBytes = 2 * 1024 * 1024

export const competitionLogoAddress = (id: string, logo: string) =>
  `/api/v1/competitions/${id}/logos/${logo}/image`

export function setCompetitionLogo(id: string, file: File) {
  const form = new FormData()
  form.set("file", file)
  return requestJson<FullCompetition>(
    "PUT",
    `/competitions/${id}/logo`,
    form,
    uploadTimeoutMs
  )
}

export const setCompetitionCTFtimeLogo = (id: string, event: number) =>
  requestJson<FullCompetition>(
    "PUT",
    `/competitions/${id}/ctftime-logo`,
    { event },
    uploadTimeoutMs
  )

export const removeCompetitionLogo = (id: string) =>
  requestDeletion(`/competitions/${id}/logo`)

export const deleteCompetition = (id: string) =>
  requestDeletion(`/competitions/${id}`)

export const getDeletedCompetitions = (teamId: string) =>
  requestJson<DeletedItem[]>("GET", `/teams/${teamId}/deleted-competitions`)

export const restoreCompetition = (id: string) =>
  requestJson<Competition>("POST", `/competitions/${id}/restore`)

export async function getBoard(competitionId: string) {
  const board = await requestJson<Board>(
    "GET",
    `/competitions/${competitionId}/board`
  )
  rememberCompetition(board.competition)
  return board
}

/** Gives the claims that ran after `from`. */
export const getClaimHistory = (competitionId: string, from: Date) =>
  requestJson<ClaimHistory>(
    "GET",
    `/competitions/${competitionId}/claims?from=${from.toISOString()}`
  )

/** Gives the changes after the event `since`. */
export const getChanges = (competitionId: string, since: number) =>
  requestJson<Changes>(
    "GET",
    `/competitions/${competitionId}/changes?since=${since}`
  )

export const getAnnouncements = (competitionId: string) =>
  requestJson<AnnouncementList>(
    "GET",
    `/competitions/${competitionId}/announcements`
  )

export const addAnnouncement = (
  competitionId: string,
  details: AnnouncementDetails
) =>
  requestJson<Announcement>(
    "POST",
    `/competitions/${competitionId}/announcements`,
    details
  )

/** Fails when the announcement has a newer version. */
export const editAnnouncement = (
  id: string,
  version: number,
  changes: Partial<AnnouncementDetails>
) =>
  requestJson<Announcement>("PATCH", `/announcements/${id}`, {
    version,
    ...changes,
  })

export const deleteAnnouncement = (id: string) =>
  requestDeletion(`/announcements/${id}`)

export const getCTFdOverview = (competitionId: string) =>
  requestJson<CTFdOverview>("GET", `/competitions/${competitionId}/platform`)

export const setCTFdSource = (competitionId: string, input: CTFdSourceInput) =>
  requestJson<CTFdSource>(
    "PUT",
    `/competitions/${competitionId}/platform`,
    input
  )

/** Counts a connection that is gone already as deleted. */
export async function deleteCTFdSource(competitionId: string) {
  try {
    await request("DELETE", `/competitions/${competitionId}/platform`)
  } catch (error) {
    if (!isSourceNotFound(error)) throw error
  }
}

/** Gives null when CTFd failed. The connection then tells why. */
export async function syncCTFd(competitionId: string) {
  const { result } = await requestJson<{ result: CTFdSyncResult | null }>(
    "POST",
    `/competitions/${competitionId}/platform/sync`,
    undefined,
    syncTimeoutMs
  )
  return result
}

const accountMemberPath = (competitionId: string, accountId: string) =>
  `/competitions/${competitionId}/platform/accounts/${accountId}/member`

export const chooseCTFdAccountMember = async (
  competitionId: string,
  accountId: string,
  userId: string
) => {
  await request("PUT", accountMemberPath(competitionId, accountId), {
    user: userId,
  })
}

export const resetCTFdAccountMember = async (
  competitionId: string,
  accountId: string
) => {
  await request("DELETE", accountMemberPath(competitionId, accountId))
}

/** Replaces the challenge that a sync added by one of the team. */
export const linkToCTFd = (challengeId: string, ctfdId: string) =>
  requestJson<Challenge>("PUT", `/challenges/${challengeId}/platform-link`, {
    external_id: ctfdId,
  })

export const createChallenge = (
  competitionId: string,
  details: ChallengeDetails
) =>
  requestJson<FullChallenge>(
    "POST",
    `/competitions/${competitionId}/challenges`,
    details
  )

export const getChallenge = (id: string) =>
  requestJson<FullChallenge & Pick<Board, "cursor">>("GET", `/challenges/${id}`)

/** Gives the newest events, or those before the event `before`. */
export const getChallengeEvents = (
  id: string,
  limit: number,
  before?: number
) =>
  requestJson<EventPage>(
    "GET",
    `/challenges/${id}/events?limit=${limit}${before ? `&before=${before}` : ""}`
  )

/** Fails when the challenge has a newer version. */
export const editChallenge = (
  id: string,
  version: number,
  changes: Partial<ChallengeDetails>
) =>
  requestJson<FullChallenge>("PATCH", `/challenges/${id}`, {
    version,
    ...changes,
  })

export const moveChallenge = (
  id: string,
  move: { from: ChallengeState; to: ChallengeState; note: string }
) => requestJson<FullChallenge>("PUT", `/challenges/${id}/state`, move)

/** Gives the newest versions, or those before the version `before`. */
export const getChallengeVersions = (id: string, before?: number) =>
  requestJson<ChallengeVersionPage>(
    "GET",
    `/challenges/${id}/versions${before ? `?before=${before}` : ""}`
  )

export const getChallengeRevision = (id: string, version: number) =>
  requestJson<ChallengeRevision>("GET", `/challenges/${id}/versions/${version}`)

/** Deletes a file of the team with all its versions, which can be restored. */
export const deleteAttachment = (id: string) =>
  requestDeletion(`/attachments/${id}`)

export const restoreAttachment = (id: string) =>
  requestJson<Attachment>("POST", `/attachments/${id}/restore`)

/** Deletes a deleted file permanently. */
export const purgeAttachment = (id: string) =>
  request("POST", `/attachments/${id}/purge`)

export const attachmentAddress = (id: string, version: number) =>
  `/api/v1/attachments/${id}/versions/${version}`

export const challengePictureAddress = (challengeId: string, sha256: string) =>
  `/api/v1/challenges/${challengeId}/pictures/${sha256}/image`

export const attachmentImageAddress = (id: string, version: number) =>
  `${attachmentAddress(id, version)}/image`

export async function getAttachmentBytes(id: string, version: number) {
  const response = await request(
    "GET",
    `/attachments/${id}/versions/${version}`
  )
  return response.arrayBuffer().catch(() => {
    throw new RequestError()
  })
}

/** Throws not_text for content that is not text. */
export async function getAttachmentText(id: string, version: number) {
  const text = textOf(await getAttachmentBytes(id, version))
  if (text !== undefined) return text
  throw new RequestError(422, "not_text")
}

/** Gives nothing for content that is not UTF-8 text. */
export function textOf(content: ArrayBuffer) {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(content)
    if (!text.includes("\0")) return text
  } catch {
    // Not UTF-8.
  }
}

export const writeupArchiveAddress = (competitionId: string) =>
  `/api/v1/competitions/${competitionId}/writeups/archive`

export type WriteupDocumentSection = {
  challenge: string
  anchor: string
  category_heading: string
  text: string
  pictures: { address: string; width: number; height: number }[]
}

export type WriteupDocument = {
  contents: string
  sections: WriteupDocumentSection[]
}

/** The writeups of the solved challenges, as the archive collects them. */
export const getWriteupDocument = (competitionId: string) =>
  requestJson<WriteupDocument>(
    "GET",
    `/competitions/${competitionId}/writeups/document`
  )

/** Gives the current writeup, or what an earlier `version` of it was. */
export const getWriteup = (challengeId: string, version?: number) =>
  requestJson<Writeup>(
    "GET",
    `/challenges/${challengeId}/writeup${version ? `?version=${version}` : ""}`
  )

/** Gives the newest versions, or those before the version `before`. */
export const getWriteupVersions = (challengeId: string, before?: number) =>
  requestJson<WriteupVersionPage>(
    "GET",
    `/challenges/${challengeId}/writeup/versions${before ? `?before=${before}` : ""}`
  )

/** Fails when the writeup has a newer version than `version`. */
export const saveWriteup = (
  challengeId: string,
  version: number,
  text: string
) =>
  requestJson<Writeup>("PUT", `/challenges/${challengeId}/writeup`, {
    version,
    text,
  })

export type WriteupDue = {
  competition: { id: string; team: string; name: string }
  challenge: { id: string; name: string; points: number | null }
}

/** Challenges of every team whose writeup the logged-in user is to write, the latest competition first. */
export const getWriteupsDue = () =>
  requestJson<WriteupDue[]>("GET", "/me/writeups-due")

type WriteupCompletionAnswer = { completed: WriteupCompletion | null }

/** Fails when the writeup has a newer version than `version`. */
export const completeWriteup = (challengeId: string, version: number) =>
  requestJson<WriteupCompletionAnswer>(
    "PUT",
    `/challenges/${challengeId}/writeup/completion`,
    { version }
  )

export const reopenWriteup = (challengeId: string) =>
  requestJson<WriteupCompletionAnswer>(
    "DELETE",
    `/challenges/${challengeId}/writeup/completion`
  )

type WriteupAuthorAnswer = { author: WriteupAuthor | null }

const putWriteupAuthor = (
  challengeId: string,
  body: { user: string; if_unassigned?: boolean }
) =>
  requestJson<WriteupAuthorAnswer>(
    "PUT",
    `/challenges/${challengeId}/writeup/author`,
    body
  )

export const nameWriteupAuthor = (challengeId: string, userId: string) =>
  putWriteupAuthor(challengeId, { user: userId })

/** Fails when somebody else has become the author meanwhile. */
export const takeWriteup = (challengeId: string, userId: string) =>
  putWriteupAuthor(challengeId, { user: userId, if_unassigned: true })

export const resetWriteupAuthor = (challengeId: string) =>
  requestJson<WriteupAuthorAnswer>(
    "DELETE",
    `/challenges/${challengeId}/writeup/author`
  )

export const addFinding = (challengeId: string, details: FindingDetails) =>
  requestJson<Finding>("POST", `/challenges/${challengeId}/findings`, details)

/** Fails when the finding has a newer version, or is no longer open. */
export const editFinding = (
  challengeId: string,
  number: number,
  version: number,
  changes: Partial<FindingDetails>
) =>
  requestJson<Finding>(
    "PATCH",
    `/challenges/${challengeId}/findings/${number}`,
    { version, ...changes }
  )

/** Fails when the finding has a newer version than the one that the verdict is about. */
export const judgeFinding = (
  challengeId: string,
  number: number,
  version: number,
  verdict: VerdictDetails
) =>
  requestJson<Finding>(
    "POST",
    `/challenges/${challengeId}/findings/${number}/verdicts`,
    { version, ...verdict }
  )

/** Fails unless the user made the verdict a moment ago and nobody has changed or commented on the finding since. */
export const undoVerdict = (
  challengeId: string,
  number: number,
  version: number
) =>
  requestJson<Finding>(
    "POST",
    `/challenges/${challengeId}/findings/${number}/verdicts/${version}/undo`
  )

/** Comments on a finding, or on the challenge itself. */
export const addComment = (
  challengeId: string,
  text: string,
  finding?: number
) =>
  requestJson<Comment>("POST", `/challenges/${challengeId}/comments`, {
    text,
    finding,
  })

export const getFlags = (challengeId: string) =>
  requestJson<(Flag & { text: string })[]>(
    "GET",
    `/challenges/${challengeId}/flags`
  )

/** Gives the earlier flag when the challenge has the text already. */
export async function saveFlag(challengeId: string, details: FlagDetails) {
  const path = `/challenges/${challengeId}/flags`
  const response = await request("POST", path, details)
  const flag = await readJson<Omit<SavedFlag, "isNew">>(response)
  return { ...flag, isNew: response.status === 201 }
}

export const judgeFlag = (id: string, judgment: FlagJudgmentDetails) =>
  requestJson<Flag>("PUT", `/flags/${id}/status`, judgment)

export const claimWork = async (challengeId: string, work: ClaimDetails) => {
  const path = `/challenges/${challengeId}/claims`
  return (await requestJson<{ claim: Claim }>("POST", path, work)).claim
}

export const renewClaim = (id: string) =>
  requestJson<Claim>("POST", `/claims/${id}/renew`)

/** Ends the work, or gives work that has ended its first result. */
export const releaseClaim = (id: string, result?: string) =>
  requestJson<Claim>("POST", `/claims/${id}/release`, result && { result })

export const deleteChallenge = (id: string) =>
  requestDeletion(`/challenges/${id}`)

export const getInvites = (teamId: string) =>
  requestJson<Invite[]>("GET", `/teams/${teamId}/invites`)

export const createInvite = (teamId: string, details: InviteDetails) =>
  requestJson<CreatedInvite>("POST", `/teams/${teamId}/invites`, details)

export const deleteInvite = (id: string) => requestDeletion(`/invites/${id}`)

/** Gives the user's own API tokens, and those of every member to a captain. */
export const getApiTokens = (teamId: string) =>
  requestJson<ApiToken[]>("GET", `/teams/${teamId}/tokens`)

export const createApiToken = (teamId: string, details: ApiTokenDetails) =>
  requestJson<CreatedApiToken>("POST", `/teams/${teamId}/tokens`, details)

export const revokeApiToken = (id: string) => requestDeletion(`/tokens/${id}`)

export const lookUpInvite = (token: string) =>
  requestJson<InviteOffer>("POST", "/invites/lookup", { token })

export const joinTeam = (token: string) =>
  requestJson<User>("POST", "/invites/accept", { token })

export const joinWithNewAccount = async (
  token: string,
  name: string,
  password: string
) =>
  withKeptSession(
    await requestJson<User>("POST", "/invites/accept", {
      token,
      name,
      password,
    })
  )

export type UserSummary = {
  id: string
  name: string
  picture: Picture
  is_admin: boolean
  disabled: boolean
  teams: string[]
  only_captain_of: string[]
  invited_by: UserIdentity | null
  created_at: string | null
  last_login_at: string | null
}

export type UserChange =
  | "disable"
  | "enable"
  | "add-administrator"
  | "remove-administrator"
  | "revoke-api-tokens"

export type ResetLinkLookup = { name: string; expires_at: string }

export async function getUsers() {
  const users = await requestJson<UserSummary[]>("GET", "/system/users")
  rememberPictures(users)
  return users
}

/** `password` is that of the administrator. */
export async function changeUser(
  userId: string,
  change: UserChange,
  password: string
) {
  await request("POST", `/system/users/${userId}/${change}`, { password })
}

export const createResetLink = (userId: string, password: string) =>
  requestJson<{ token: string }>("POST", `/system/users/${userId}/reset-link`, {
    password,
  })

export const lookUpResetLink = (token: string) =>
  requestJson<ResetLinkLookup>("POST", "/password-resets/lookup", { token })

export async function resetPassword(token: string, password: string) {
  await request("POST", "/password-resets/use", { token, password })
}
