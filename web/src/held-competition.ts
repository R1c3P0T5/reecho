import type { BoardCompetition } from "@/api"

let held: BoardCompetition | undefined

/** The competition whose board and members the open page keeps up to date. The next page need not request them. */
export const heldCompetition = () => held

/** Gives a function that lets go of it. */
export function holdCompetition(competition: BoardCompetition) {
  held = competition
  return () => {
    held = undefined
  }
}
