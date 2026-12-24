import type { Challenge, ChallengeEvent, Claim, Finding } from "@/api"
import { LinkedNote } from "@/components/linked-note"
import { ValueChange } from "@/components/value-change"
import { WorkResult } from "@/components/work-result"
import type { ChallengeField } from "@/edits"
import { useText } from "@/i18n/language"

type Props = {
  event: ChallengeEvent
  challenge: Challenge
  /** The claim that the event is about. */
  claim?: Claim
  /** The finding that the event is about. */
  finding?: Finding
}

/** The line that goes with a move, with work or with a finding, or the old and new values of an edit. */
export function EventDetails({ event, challenge, claim, finding }: Props) {
  const text = useText()
  const line = finding?.title ?? lineOf(event, claim)
  if (line) {
    return (
      <p className="text-foreground">
        <LinkedNote>{line}</LinkedNote>
      </p>
    )
  }
  if (event.type === "claim_released" || event.type === "claim_expired") {
    return claim && <WorkResult challenge={challenge} claim={claim} />
  }
  if (event.type !== "challenge_updated") return null
  const changed = Object.entries(event.data.changed) as [
    ChallengeField,
    { from: string | number | null; to: string | number | null },
  ][]
  return (
    changed
      // The event of a description leaves its text out.
      .filter(([field]) => field !== "description")
      .map(([field, { from, to }]) => (
        <p key={field}>
          {text.labelled(text[field])}
          <ValueChange from={from} to={to} />
        </p>
      ))
  )
}

function lineOf({ type, data }: ChallengeEvent, claim?: Claim) {
  if (type === "challenge_moved") return data.note
  if (type === "claimed") return claim?.note
}
