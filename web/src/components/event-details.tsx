import type { ChallengeEvent } from "@/api"
import type { Field } from "@/challenge-edit"
import { UntrustedText } from "@/components/untrusted-text"
import { ValueChange } from "@/components/value-change"
import { useText } from "@/i18n/language"

/** The note of a move, or the old and new values of an edit. */
export function EventDetails({ event }: { event: ChallengeEvent }) {
  const text = useText()
  if (event.type === "challenge_moved" && event.data.note) {
    return (
      <p className="text-foreground">
        <UntrustedText>{event.data.note}</UntrustedText>
      </p>
    )
  }
  if (event.type !== "challenge_updated") return null
  const changed = Object.entries(event.data.changed) as [
    Field,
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
