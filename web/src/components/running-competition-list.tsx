import type { ReactNode } from "react"

/** The running competitions as cards, side by side where each keeps its width. */
export function RunningCompetitionList({ children }: { children: ReactNode }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(20rem,100%),1fr))] gap-3">
      {children}
    </ul>
  )
}
