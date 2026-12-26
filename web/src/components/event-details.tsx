import type { Challenge, ChallengeEvent, Claim, Finding } from "@/api"
import { LinkedNote } from "@/components/linked-note"
import { StateNoteText } from "@/components/state-note-text"
import { ValueChange } from "@/components/value-change"
import { WorkResult } from "@/components/work-result"
import { useText } from "@/i18n/language"

/** The event leaves out the values of the others, or its summary tells them. */
const shownFields = ["name", "category", "points", "connection"] as const

type Props = {
  event: ChallengeEvent
  challenge: Challenge
  /** The claim that the event is about. */
  claim?: Claim
  /** The finding that the event is about. */
  finding?: Finding
}

/** The line that goes with a move, with work, with a finding, with a file or with an announcement, or the old and new values of an edit. */
export function EventDetails({ event, challenge, claim, finding }: Props) {
  const text = useText()
  if (event.type === "challenge_moved") {
    const { note } = event.data
    return (
      note && (
        <p className="text-foreground">
          <StateNoteText>{note}</StateNoteText>
        </p>
      )
    )
  }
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
  const { changed } = event.data
  return shownFields.map((field) => {
    const change = changed[field]
    return (
      change && (
        <p key={field}>
          {text.labelled(text[field])}
          <ValueChange from={change.from} to={change.to} />
        </p>
      )
    )
  })
}

function lineOf({ type, data }: ChallengeEvent, claim?: Claim) {
  if (type === "claimed") return claim?.note
  if (
    type === "attachment_added" ||
    type === "attachment_deleted" ||
    type === "attachment_restored" ||
    type === "attachment_purged"
  ) {
    return data.name
  }
  if ("headline" in data) return data.headline
}
