import { actorName } from "@/actors"
import { type Challenge, isGone, type RequestError } from "@/api"
import { activeClaims } from "@/claims"
import { ItemNotice } from "@/components/item-notice"
import { useViewer } from "@/hooks/use-viewer"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"
import { serverNow } from "@/server-clock"
import { visibleText } from "@/visible-text"

type Props = {
  /** The challenge as the user saw it. */
  challenge: Challenge
  /** The challenge as the page has it now. */
  latest?: Challenge
  failure: RequestError
  onDismiss: () => void
}

export function MoveFailure({ challenge, latest, failure, onDismiss }: Props) {
  const text = useText()
  const viewer = useViewer()

  function describe() {
    if (!latest || isGone(failure)) return text.challengeDeleted
    // The state is still the old one when the page could not be refreshed.
    if (failure.code === "state_changed" && latest.state !== challenge.state) {
      return text.movedByOthers(text.states[latest.state])
    }
    return text.sentences(text.notMoved, reason(latest))
  }

  function reason({ claims }: Challenge) {
    const names = activeClaims(claims, serverNow())
      .filter(({ actor }) => actor.user.id !== viewer.id)
      .map(({ actor }) => visibleText(actorName(actor)))
    // Their work can have ended since the server refused.
    if (failure.code !== "others_working" || names.length === 0) {
      return describeFailure(failure, text)
    }
    return text.othersWorking(names.join(text.listSeparator), names.length)
  }

  return (
    <ItemNotice
      itemName={challenge.name}
      message={describe()}
      onDismiss={onDismiss}
    />
  )
}
