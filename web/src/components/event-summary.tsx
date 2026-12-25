import { actorName, isSameActor } from "@/actors"
import type { ChallengeEvent, Claim, CloseReason, FindingStatus } from "@/api"
import { LinkedText } from "@/components/linked-text"
import { useMemberNames } from "@/hooks/use-member-names"
import { useLanguage, useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  event: ChallengeEvent
  /** The claim that the event is about. */
  claim?: Claim
}

/** Tells what the actor did. Stands after the name of the actor. */
export function EventSummary({ event, claim }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const memberNames = useMemberNames()
  const { type, actor, data } = event

  switch (type) {
    case "challenge_added":
      return text.events.added
    case "challenge_updated": {
      const { locked, missing_on_platform: missing, ...edited } = data.changed
      const fields = Object.keys(edited) as (keyof typeof edited)[]
      const names = fields.map((field) => text[field])
      return [
        names.length > 0 &&
          text.events.updated(new Intl.ListFormat(language).format(names)),
        locked && text.events[locked.to ? "locked" : "unlocked"],
        missing && text.events[missing.to ? "missing" : "listedAgain"],
      ]
        .filter(Boolean)
        .join(text.events.separator)
    }
    case "challenge_linked":
      return actor.system ? text.events.takenOver : text.events.linked
    case "challenge_unlinked":
      return text.events.replaced
    case "hints_unlocked":
      return text.events.hintsUnlocked(data.hints.length)
    case "challenge_moved":
      return data.from === data.to
        ? text.events.noted
        : text.events.moved(text.states[data.from], text.states[data.to])
    case "claimed":
      return text.events.startedWork
    case "claim_renewed":
      return text.events.renewedWork
    case "claim_released":
      return !claim || isSameActor(claim.actor, actor)
        ? text.events.stoppedWork
        : text.events.stoppedWorkOf(visibleText(actorName(claim.actor)))
    case "claim_expired":
      return text.events.workExpired
    case "finding_added":
      return (
        <LinkedText>{text.events.findingAdded(`#${data.finding}`)}</LinkedText>
      )
    case "finding_edited":
      return (
        <LinkedText>{text.events.findingEdited(`#${data.finding}`)}</LinkedText>
      )
    case "finding_judged":
      return (
        <LinkedText>
          {text.events.findingJudged[judgementOf(data)](`#${data.finding}`)}
        </LinkedText>
      )
    case "verdict_undone":
      return (
        <LinkedText>{text.events.verdictUndone(`#${data.finding}`)}</LinkedText>
      )
    case "commented":
      return data.finding ? (
        <LinkedText>{text.events.commentedOn(`#${data.finding}`)}</LinkedText>
      ) : (
        text.events.commented
      )
    case "flag_added":
      return text.events.flagAdded
    case "flag_judged":
      return text.events.flagJudged[data.to]
    case "attachment_added":
      return data.version === 1
        ? text.events.fileAdded
        : text.events.fileVersionAdded(data.version)
    case "announcement_added":
      return text.events.announcementAdded
    case "announcement_edited":
      return text.events.announcementEdited[data.change]
    case "announcement_deleted":
      return text.events.announcementDeleted
    case "attachment_deleted":
      return text.events.fileDeleted
    case "attachment_restored":
      return text.events.fileRestored
    case "attachment_purged":
      return data.expired
        ? text.events.expiredFilePurged
        : text.events.filePurged
    case "writeup_updated":
      return data.version === 1
        ? text.events.writeupAdded
        : text.events.writeupUpdated
    case "writeup_author_changed": {
      const { user } = data
      if (user === null) return text.events.writeupAuthorReset
      if (user === actor.user?.id) return text.events.writeupAuthorSelf
      const name = memberNames.get(user) ?? text.events.formerMember
      return text.events.writeupAuthorNamed(visibleText(name))
    }
    case "assigned":
    case "unassigned": {
      if (data.user === actor.user?.id) return text.events[`${type}Self`]
      const name = memberNames.get(data.user) ?? text.events.formerMember
      return text.events[type](visibleText(name))
    }
    default:
      return text.events.unknown
  }
}

type Judgement = {
  from: FindingStatus
  to: FindingStatus
  reason?: CloseReason
}

function judgementOf({ from, to, reason }: Judgement) {
  if (to === "confirmed") return to
  return reason ?? (from === "confirmed" ? "overturned" : "reopened")
}
