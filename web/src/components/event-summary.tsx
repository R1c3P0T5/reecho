import { actorName, isSameActor } from "@/actors"
import type { ChallengeEvent, Claim, CloseReason, FindingStatus } from "@/api"
import { LinkedText } from "@/components/linked-text"
import type { ChallengeField } from "@/edits"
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
      const names = (Object.keys(data.changed) as ChallengeField[]).map(
        (field) => text[field]
      )
      return text.events.updated(new Intl.ListFormat(language).format(names))
    }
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
