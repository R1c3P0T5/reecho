import { useState } from "react"

import type { ListedCompetition } from "@/api"
import { EndedCompetition } from "@/components/ended-competition"
import { ShowAll } from "@/components/show-all"
import { useText } from "@/i18n/language"

const shownAtFirst = 10

type Props = {
  competitions: ListedCompetition[]
  /** Opens the list when it holds this one further down. */
  restoredId?: string
}

export function EndedCompetitions({ competitions, restoredId }: Props) {
  const text = useText()
  const [showsAll, setShowsAll] = useState(false)
  const [openedFor, setOpenedFor] = useState<string>()
  const restoredAt = competitions.findIndex(({ id }) => id === restoredId)
  if (restoredAt >= shownAtFirst && openedFor !== restoredId) {
    setOpenedFor(restoredId)
    setShowsAll(true)
  }
  const shown = showsAll ? competitions : competitions.slice(0, shownAtFirst)
  return (
    <>
      <ul className="divide-y border-y">
        {shown.map((competition) => (
          <EndedCompetition key={competition.id} competition={competition} />
        ))}
      </ul>
      {competitions.length > shownAtFirst && (
        <ShowAll
          showsAll={showsAll}
          count={competitions.length}
          label={text.showAllCompetitions(competitions.length - shownAtFirst)}
          onToggle={() => setShowsAll(!showsAll)}
        />
      )}
    </>
  )
}
