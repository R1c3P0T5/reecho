import { createContext, useContext } from "react"

import type { BoardCompetition } from "@/api"
import type { BoardControl } from "@/hooks/use-board"

type CompetitionInView = { competition: BoardCompetition; board: BoardControl }

export const CompetitionContext = createContext<CompetitionInView | null>(null)

/** The competition that the page belongs to, with its board. */
export function useCompetition() {
  const inView = useContext(CompetitionContext)
  if (!inView) throw new Error("No CompetitionContext around the component")
  return inView
}
