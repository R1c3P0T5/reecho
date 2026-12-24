import type { ChallengeEvent } from "@/api"
import type { Field } from "@/challenge-edit"
import { useMemberNames } from "@/hooks/use-member-names"
import { useLanguage, useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

/** Tells what the actor did. Stands after the name of the actor. */
export function EventSummary({ event }: { event: ChallengeEvent }) {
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
    case "assigned":
    case "unassigned": {
      if (data.user === actor.user.id) return text.events[`${type}Self`]
      const name = memberNames.get(data.user) ?? text.events.formerMember
      return text.events[type](visibleText(name))
    }
  }
}
