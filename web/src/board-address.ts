import type { Location } from "react-router"

/** Goes with a link from the board, so that the way back keeps the filters. */
export const fromBoard = ({ search }: Location) => ({ boardSearch: search })

/** The board as the link to this page left it. */
export function boardAddress(competitionId: string, { state }: Location) {
  return `/competitions/${competitionId}${state?.boardSearch ?? ""}`
}
