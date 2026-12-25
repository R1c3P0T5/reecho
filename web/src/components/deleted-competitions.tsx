import { useEffect, useId, useState } from "react"

import {
  type Competition,
  type DeletedItem as Deleted,
  getDeletedCompetitions,
  restoreCompetition,
} from "@/api"
import { DeletedItem } from "@/components/deleted-item"
import { UntrustedText } from "@/components/untrusted-text"
import { useDeleted } from "@/hooks/use-deleted"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  teamId: string
  competitions: Competition[]
  heading: "h2" | "h3"
  /** Also without a competition, when the list has only changed. */
  onRestored: (restored?: Competition) => Promise<void>
}

/** Shown only when the team has a competition to restore. */
export function DeletedCompetitions({
  teamId,
  competitions,
  heading: Heading,
  onRestored,
}: Props) {
  const text = useText().deletedCompetitions
  const headingId = useId()
  const deleted = useDeleted(() => getDeletedCompetitions(teamId), competitions)
  const [renamed, setRenamed] = useState<Competition>()
  const [gone, setGone] = useState<Deleted>()
  const focusOnceListed = useFocusOnceListed()

  async function showRestored(restored: Competition, former: Deleted) {
    if (restored.handle !== former.handle) setRenamed(restored)
    setGone(undefined)
    await onRestored(restored)
    focusOnceListed(restored.id)
  }

  // Reloading the competitions also asks for the deleted ones again.
  async function showGone(competition: Deleted) {
    setGone(competition)
    await onRestored()
  }

  return (
    <>
      {renamed && (
        <p role="status" className="wrap-anywhere text-pretty">
          <UntrustedText>
            {text.newHandle(renamed.name, renamed.handle)}
          </UntrustedText>
        </p>
      )}
      {gone && (
        <p role="alert" className="wrap-anywhere text-pretty">
          <UntrustedText>{text.gone(gone.name)}</UntrustedText>
        </p>
      )}
      {deleted.length > 0 && (
        <section
          aria-labelledby={headingId}
          className="flex flex-col gap-2 pt-4"
        >
          <Heading
            id={headingId}
            className={
              Heading === "h2" ? "font-semibold" : "text-muted-foreground"
            }
          >
            {text.title}
          </Heading>
          <ul className="divide-y border-y">
            {deleted.map((competition) => (
              <DeletedItem
                key={competition.id}
                item={competition}
                restore={restoreCompetition}
                onRestored={showRestored}
                onGone={showGone}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/** Focuses a restored competition, whose button to restore it goes away. */
function useFocusOnceListed() {
  const [competitionId, setCompetitionId] = useState<string>()
  useEffect(() => {
    if (!competitionId) return
    const row = document.getElementById(itemId("competition", competitionId))
    if (!row) return
    row.focus()
    setCompetitionId(undefined)
  })
  return setCompetitionId
}
