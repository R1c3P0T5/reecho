import type { ReactNode } from "react"

import { LastVisitContext } from "@/hooks/use-last-visit"
import { useVisit } from "@/hooks/use-visit"

type Props = {
  competitionId: string
  /** The last event that the page shows. */
  cursor: number
  children: ReactNode
}

/** Records the visit to a competition, and tells the page about the one before. */
export function LastVisitTracker({ competitionId, cursor, children }: Props) {
  return (
    <LastVisitContext value={useVisit(competitionId, cursor)}>
      {children}
    </LastVisitContext>
  )
}
