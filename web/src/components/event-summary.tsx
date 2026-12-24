import { actorName, isSameActor } from "@/actors"
import type { ChallengeEvent, Claim } from "@/api"
import type { Field } from "@/challenge-edit"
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
      const names = (Object.keys(data.changed) as Field[]).map(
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
    case "assigned":
    case "unassigned": {
      if (data.user === actor.user.id) return text.events[`${type}Self`]
      const name = memberNames.get(data.user) ?? text.events.formerMember
      return text.events[type](visibleText(name))
    }
  }
}
