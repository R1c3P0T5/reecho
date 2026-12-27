import { systemNames } from "@/actors"
import type { TeamEvent } from "@/api"
import type { Text } from "@/i18n/en"
import type { TeamNames } from "@/team-activity"

type Sentence = keyof Text["teamActivity"]["sentences"]

type Description = {
  sentences: Sentence[]
  /** Of the things in the sentences. */
  names: Record<string, string | undefined>
  /** The edited fields that the sentences do not name. */
  fields?: string[]
}

/** Says what happened to the team, or that the event is of a type unknown here. */
export function describeTeamEvent(
  event: TeamEvent,
  { users, competitions }: TeamNames
): Description {
  const { type, competition, actor, data } = event
  // The event may hold an older name than `users`.
  const names = {
    actor: actor.user
      ? (users.get(actor.user.id) ?? actor.user.name)
      : systemNames[actor.system],
  }
  switch (type) {
    case "team_changed":
      if (data.change === "deleted")
        return { sentences: ["teamDeleted"], names }
      if (data.change === "restored") {
        return { sentences: ["teamRestored"], names }
      }
      return describeTeamChange(names, data)
    case "member_password_reset":
      return { sentences: ["passwordReset"], names }
    case "member_changed":
      return {
        sentences: describeMemberChange(event),
        names: {
          ...names,
          member: users.get(data.user ?? ""),
          inviter: users.get(data.invited_by ?? ""),
          invite: data.invite_name,
        },
      }
    case "invite_added":
      return {
        sentences: [data.name ? "inviteAdded" : "unnamedInviteAdded"],
        names: { ...names, invite: data.name },
      }
    case "invite_deleted":
      return {
        sentences: [data.name ? "inviteDeleted" : "unnamedInviteDeleted"],
        names: { ...names, invite: data.name },
      }
    case "token_added":
      return {
        sentences: ["tokenAdded"],
        names: { ...names, token: data.name },
      }
    case "token_revoked":
      return {
        sentences: [
          data.owner === actor.user?.id ? "tokenRevoked" : "otherTokenRevoked",
        ],
        names: {
          ...names,
          token: data.name,
          member: users.get(data.owner ?? ""),
        },
      }
    case "competition_changed":
      return describeCompetitionChange(
        { ...names, competition: competitions.get(competition ?? "") },
        data
      )
    case "announcement_added":
    case "announcement_edited":
    case "announcement_deleted":
      return {
        sentences: [
          platformAnnouncementChanges[data.change ?? ""] ??
            announcementChanges[type],
        ],
        names: { ...names, competition: competitions.get(competition ?? "") },
      }
    case "announcements_imported":
      return {
        sentences: [
          data.count === 1 ? "announcementAdded" : "announcementsImported",
        ],
        names: {
          ...names,
          competition: competitions.get(competition ?? ""),
          count: String(data.count),
        },
      }
    case "platform_connection_changed":
      return {
        sentences: [ctfdSourceChanges[data.change ?? ""] ?? "unknown"],
        names: { ...names, competition: competitions.get(competition ?? "") },
      }
    case "platform_account_changed":
      return {
        sentences: [data.user ? "ctfdAccountMember" : "ctfdAccountNoMember"],
        names: {
          ...names,
          competition: competitions.get(competition ?? ""),
          account: data.account,
          member: users.get(data.user ?? ""),
        },
      }
    case "platform_sync_requested":
      return {
        sentences: ["ctfdSyncRequested"],
        names: { ...names, competition: competitions.get(competition ?? "") },
      }
    case "attachment_deleted":
    case "attachment_restored":
      return {
        sentences: [
          type === "attachment_deleted" ? "fileDeleted" : "fileRestored",
        ],
        names: { ...names, file: data.name },
      }
    case "attachment_purged":
      return {
        sentences: [data.expired ? "expiredFilePurged" : "filePurged"],
        names: { ...names, file: data.name },
      }
    default:
      return { sentences: ["unknown"], names }
  }
}

const announcementChanges = {
  announcement_added: "announcementAdded",
  announcement_edited: "announcementEdited",
  announcement_deleted: "announcementDeleted",
} as const

const platformAnnouncementChanges: Record<string, Sentence | undefined> = {
  withdrawn: "announcementWithdrawn",
  restored: "announcementRestored",
}

const ctfdSourceChanges: Record<string, Sentence | undefined> = {
  set: "ctfdConnected",
  replaced: "ctfdConnectionChanged",
  removed: "ctfdDisconnected",
}

function describeTeamChange(
  names: Description["names"],
  { changed: { name, handle, claim_minutes } = {} }: TeamEvent["data"]
): Description {
  if (claim_minutes && !name && !handle) {
    return {
      sentences: ["claimTimeChanged"],
      names: {
        ...names,
        from: String(claim_minutes.from),
        to: String(claim_minutes.to),
      },
    }
  }
  const all = {
    ...names,
    from: name?.from,
    to: name?.to,
    fromHandle: handle?.from,
    toHandle: handle?.to,
  } as Description["names"]
  if (name && !name.from) return { sentences: ["teamCreated"], names: all }
  if (name && handle) {
    return { sentences: ["teamRenamed", "alsoHandleChanged"], names: all }
  }
  if (name) return { sentences: ["teamRenamed"], names: all }
  return { sentences: [handle ? "handleChanged" : "unknown"], names: all }
}

function describeMemberChange({ actor, data }: TeamEvent): Sentence[] {
  const { user, from, to, invited_by, invite_name } = data
  const isOwnChange = actor.user?.id === user
  if (!from) {
    if (!invited_by) return ["joinedAsCaptain"]
    return invite_name ? ["joined", "withInvite"] : ["joined"]
  }
  if (!to) return [isOwnChange ? "left" : "removed"]
  if (to === "captain") return ["madeCaptain"]
  return [isOwnChange ? "steppedDown" : "madeMember"]
}

function describeCompetitionChange(
  names: Description["names"],
  { change, changed = {} }: TeamEvent["data"]
): Description {
  if (change === "added") return { sentences: ["competitionAdded"], names }
  if (change === "deleted") return { sentences: ["competitionDeleted"], names }
  if (change === "restored")
    return { sentences: ["competitionRestored"], names }
  if (change === "purged") return { sentences: ["competitionPurged"], names }
  if (change === "logo_set") {
    return { sentences: ["competitionLogoSet"], names }
  }
  if (change === "logo_removed") {
    return { sentences: ["competitionLogoRemoved"], names }
  }
  if (change !== "updated") return { sentences: ["unknown"], names }
  const { name, ...others } = changed
  const fields = Object.keys(others)
  if (!name) return { sentences: ["competitionEdited"], names, fields }
  return {
    sentences: ["competitionRenamed"],
    names: { ...names, from: String(name.from), to: String(name.to) },
    fields,
  }
}
